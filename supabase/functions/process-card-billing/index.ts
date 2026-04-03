import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-cron-secret, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
  const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

  // Validate caller (cron or owner)
  const cronSecret = req.headers.get("x-cron-secret");
  const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

  if (cronSecret) {
    const { data: dbSecret } = await supabase.from("owner_settings").select("value").eq("key", "cron_secret").single();
    const effectiveSecret = (dbSecret?.value as string) || Deno.env.get("CRON_SECRET");
    if (!effectiveSecret || cronSecret !== effectiveSecret) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }
  } else {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader?.startsWith("Bearer ")) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }
    const supabaseAuth = createClient(SUPABASE_URL, Deno.env.get("SUPABASE_ANON_KEY")!, {
      global: { headers: { Authorization: authHeader } },
    });
    const { data: { user }, error } = await supabaseAuth.auth.getUser();
    if (error || !user) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }
    const { data: ownerCheck } = await supabase.rpc("is_owner", { _user_id: user.id });
    if (!ownerCheck) {
      return new Response(JSON.stringify({ error: "Forbidden" }), { status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }
  }

  try {
    const now = new Date();
    const results = { processed: 0, paid: 0, failed: 0, retried: 0, blocked: 0 };

    // Get pending card invoices
    const { data: invoices } = await supabase
      .from("billing_invoices")
      .select("id, barbershop_id, amount, attempt_number, subscription_id, idempotency_key")
      .eq("status", "pending")
      .eq("payment_method", "card_mercadopago")
      .order("created_at", { ascending: true });

    if (!invoices || invoices.length === 0) {
      return new Response(JSON.stringify({ success: true, message: "No pending card invoices", results }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    // Get MP access token
    const { data: mpConfig } = await supabase
      .from("owner_settings")
      .select("value")
      .eq("key", "mp_access_token")
      .single();

    if (!mpConfig?.value) {
      return new Response(JSON.stringify({ error: "MP access token not configured" }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    const mpToken = mpConfig.value as string;

    for (const invoice of invoices) {
      results.processed++;

      // Check retry policy (1st: immediate, 2nd: +24h, 3rd: +72h)
      if (invoice.attempt_number > 1) {
        const { data: lastAttempt } = await supabase
          .from("billing_attempts")
          .select("created_at")
          .eq("invoice_id", invoice.id)
          .order("created_at", { ascending: false })
          .limit(1)
          .single();

        if (lastAttempt) {
          const lastTime = new Date(lastAttempt.created_at);
          const hoursWait = invoice.attempt_number === 2 ? 24 : 72;
          const nextRetry = new Date(lastTime.getTime() + hoursWait * 60 * 60 * 1000);
          if (now < nextRetry) {
            continue; // Not time for retry yet
          }
        }
      }

      // Get saved payment method for barbershop
      const { data: paymentMethod } = await supabase
        .from("billing_payment_methods")
        .select("external_id")
        .eq("barbershop_id", invoice.barbershop_id)
        .eq("type", "card")
        .eq("is_default", true)
        .maybeSingle();

      if (!paymentMethod?.external_id) {
        // No saved card, mark as failed after max attempts
        if (invoice.attempt_number >= 3) {
          await supabase.from("billing_invoices").update({ status: "failed" }).eq("id", invoice.id);
          await supabase.from("barbershops").update({ status: "suspended" } as any).eq("id", invoice.barbershop_id);
          results.blocked++;
        }
        continue;
      }

      // Attempt payment via Mercado Pago
      let paymentSuccess = false;
      let paymentId = "";
      let errorMessage = "";

      try {
        const mpRes = await fetch("https://api.mercadopago.com/v1/payments", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${mpToken}`,
            "X-Idempotency-Key": invoice.idempotency_key || `${invoice.id}-${invoice.attempt_number}`,
          },
          body: JSON.stringify({
            transaction_amount: Number(invoice.amount),
            token: paymentMethod.external_id,
            description: `Assinatura SaaS - Fatura ${invoice.id.slice(0, 8)}`,
            payment_method_id: "visa", // Will be determined by token
            installments: 1,
          }),
        });

        const mpData = await mpRes.json();
        if (mpData.status === "approved") {
          paymentSuccess = true;
          paymentId = String(mpData.id);
        } else {
          errorMessage = mpData.message || mpData.status || "Payment declined";
        }
      } catch (err) {
        errorMessage = err instanceof Error ? err.message : "Payment request failed";
      }

      // Record attempt
      await supabase.from("billing_attempts").insert({
        invoice_id: invoice.id,
        barbershop_id: invoice.barbershop_id,
        attempt_number: invoice.attempt_number,
        status: paymentSuccess ? "success" : "failed",
        error_message: paymentSuccess ? null : errorMessage,
        origin: "auto",
      });

      // Log in payment_logs
      await supabase.from("payment_logs").insert({
        barbershop_id: invoice.barbershop_id,
        amount: Number(invoice.amount),
        method: "card_mercadopago",
        status: paymentSuccess ? "approved" : "rejected",
        source: "process-card-billing",
        metadata: { invoice_id: invoice.id, attempt: invoice.attempt_number, error: errorMessage || undefined },
      });

      if (paymentSuccess) {
        // Mark invoice as paid
        await supabase.from("billing_invoices").update({
          status: "paid",
          paid_at: now.toISOString(),
          payment_id: paymentId,
        }).eq("id", invoice.id);

        // Update subscription
        if (invoice.subscription_id) {
          const nextBilling = new Date(now);
          nextBilling.setMonth(nextBilling.getMonth() + 1);
          await supabase.from("billing_subscriptions").update({
            status: "active",
            paid_at: now.toISOString(),
            next_billing_at: nextBilling.toISOString(),
            retry_count: 0,
          }).eq("id", invoice.subscription_id);
        }

        // Ensure barbershop is active
        await supabase.from("barbershops").update({ status: "active" } as any).eq("id", invoice.barbershop_id);
        results.paid++;
      } else {
        // Increment attempt
        const newAttempt = invoice.attempt_number + 1;
        if (newAttempt > 3) {
          await supabase.from("billing_invoices").update({
            status: "failed",
            error_message: errorMessage,
            attempt_number: newAttempt,
          }).eq("id", invoice.id);

          // Block tenant
          await supabase.from("barbershops").update({ status: "suspended" } as any).eq("id", invoice.barbershop_id);

          // Create alert
          await supabase.from("alerts").insert({
            barbershop_id: invoice.barbershop_id,
            type: "billing_failed",
            severity: "critical",
            message: `Cobrança automática falhou após 3 tentativas. Acesso será bloqueado.`,
          });

          results.blocked++;
          results.failed++;
        } else {
          await supabase.from("billing_invoices").update({
            attempt_number: newAttempt,
            error_message: errorMessage,
          }).eq("id", invoice.id);
          results.retried++;
        }
      }
    }

    return new Response(JSON.stringify({ success: true, results }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } });
  } catch (error: unknown) {
    console.error("process-card-billing error:", error);
    return new Response(JSON.stringify({ error: error instanceof Error ? error.message : "Unknown error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } });
  }
});
