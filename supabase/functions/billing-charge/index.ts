import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-cron-secret',
};

const MP_TIMEOUT_MS = 10000;

async function fetchWithRetry(url: string, options: RequestInit, retries = 2): Promise<Response> {
  for (let i = 0; i < retries; i++) {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), MP_TIMEOUT_MS);
      const res = await fetch(url, { ...options, signal: controller.signal });
      clearTimeout(timer);
      return res;
    } catch (err) {
      if (i === retries - 1) throw err;
    }
  }
  throw new Error("fetchWithRetry exhausted");
}

async function validateCaller(req: Request): Promise<{ ok: boolean; error?: string; status?: number }> {
  const cronSecret = req.headers.get("x-cron-secret");
  if (cronSecret) {
    const expected = Deno.env.get("CRON_SECRET");
    if (expected && cronSecret === expected) return { ok: true };
    return { ok: false, error: "Unauthorized", status: 401 };
  }

  const authHeader = req.headers.get("Authorization");
  if (!authHeader?.startsWith("Bearer ")) return { ok: false, error: "Unauthorized", status: 401 };

  try {
    const supabaseAuth = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_ANON_KEY")!,
      { global: { headers: { Authorization: authHeader } } }
    );
    const { data: { user }, error } = await supabaseAuth.auth.getUser();
    if (error || !user) return { ok: false, error: "Unauthorized", status: 401 };

    const svc = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
    const { data: ownerCheck } = await svc.rpc("is_owner", { _user_id: user.id });
    if (!ownerCheck) return { ok: false, error: "Forbidden", status: 403 };
    return { ok: true };
  } catch {
    return { ok: false, error: "Unauthorized", status: 401 };
  }
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  const auth = await validateCaller(req);
  if (!auth.ok) {
    return new Response(JSON.stringify({ error: auth.error }), {
      status: auth.status || 401,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  const supabase = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
  );

  try {
    const body = await req.json().catch(() => ({}));
    const invoiceId = body.invoice_id;

    // If no invoice_id, process all pending card invoices
    const invoicesToProcess: any[] = [];

    if (invoiceId) {
      const { data: inv } = await supabase
        .from("billing_invoices")
        .select("*")
        .eq("id", invoiceId)
        .in("status", ["pending", "awaiting_payment"])
        .maybeSingle();
      if (inv) invoicesToProcess.push(inv);
    } else {
      // Process all pending card invoices
      const { data: invs } = await supabase
        .from("billing_invoices")
        .select("*")
        .eq("payment_method", "card_mercadopago")
        .in("status", ["pending", "awaiting_payment"])
        .limit(50);
      if (invs) invoicesToProcess.push(...invs);
    }

    const results = { charged: 0, failed: 0, fallback_pix: 0, skipped: 0, errors: [] as string[] };

    for (const invoice of invoicesToProcess) {
      try {
        // Get payment method for this tenant
        const { data: pm } = await supabase
          .from("billing_payment_methods")
          .select("*")
          .eq("barbershop_id", invoice.barbershop_id)
          .eq("type", "card_mercadopago")
          .eq("is_default", true)
          .maybeSingle();

        if (!pm || !pm.external_id) {
          // No card — fallback to PIX
          await supabase.rpc("billing_fallback_to_pix", { _invoice_id: invoice.id });
          results.fallback_pix++;
          continue;
        }

        // Get MP access token from owner settings (SaaS-level MP account)
        const { data: mpConfig } = await supabase
          .from("owner_settings")
          .select("value")
          .eq("key", "mp_access_token")
          .maybeSingle();

        const mpToken = mpConfig?.value ? String(mpConfig.value).replace(/^"|"$/g, '') : null;

        if (!mpToken) {
          results.errors.push(`No MP token for invoice ${invoice.id}`);
          results.skipped++;
          continue;
        }

        // Charge via Mercado Pago
        const idempotencyKey = `billing_${invoice.id}_${Date.now()}`;
        const mpResponse = await fetchWithRetry("https://api.mercadopago.com/v1/payments", {
          method: "POST",
          headers: {
            Authorization: `Bearer ${mpToken}`,
            "Content-Type": "application/json",
            "X-Idempotency-Key": idempotencyKey,
          },
          body: JSON.stringify({
            transaction_amount: Number(invoice.amount),
            description: `Assinatura SaaS - Fatura #${invoice.attempt_number}`,
            payment_method_id: "credit_card",
            token: pm.external_id,
            installments: 1,
            payer: { email: `tenant_${invoice.barbershop_id.substring(0, 8)}@billing.saas` },
            metadata: { invoice_id: invoice.id, barbershop_id: invoice.barbershop_id },
          }),
        });

        const mpData = await mpResponse.json();

        if (mpResponse.ok && mpData.status === "approved") {
          // Payment approved — confirm
          await supabase.rpc("confirm_billing_payment", {
            _barbershop_id: invoice.barbershop_id,
            _invoice_id: invoice.id,
            _payment_id: String(mpData.id),
          });

          // Update invoice payment details
          await supabase
            .from("billing_invoices")
            .update({ payment_id: String(mpData.id) })
            .eq("id", invoice.id);

          results.charged++;
        } else {
          // Payment failed — fallback to PIX
          const errorMsg = mpData.status_detail || mpData.message || "Card charge failed";

          await supabase.rpc("fail_billing_payment", {
            _barbershop_id: invoice.barbershop_id,
            _invoice_id: invoice.id,
            _error: errorMsg,
          });

          // Fallback to PIX
          await supabase.rpc("billing_fallback_to_pix", { _invoice_id: invoice.id });

          results.failed++;
          results.fallback_pix++;
        }

        // Log attempt
        await supabase.from("billing_attempts").insert({
          invoice_id: invoice.id,
          barbershop_id: invoice.barbershop_id,
          attempt_number: invoice.attempt_number,
          status: mpData.status === "approved" ? "paid" : "failed",
          origin: "auto_card",
          error_message: mpData.status !== "approved" ? (mpData.status_detail || "Card declined") : null,
        });

      } catch (err) {
        results.errors.push(`Invoice ${invoice.id}: ${String(err)}`);
        // Fallback to PIX on any error
        try {
          await supabase.rpc("billing_fallback_to_pix", { _invoice_id: invoice.id });
          results.fallback_pix++;
        } catch { /* best effort */ }
        results.failed++;
      }
    }

    // Log execution
    await supabase.from("owner_logs").insert({
      event_type: "billing_charge_executed",
      description: `Billing charge: ${results.charged} cobrados, ${results.failed} falharam, ${results.fallback_pix} fallback PIX`,
      severity: results.failed > 0 ? "warning" : "info",
      actor: "system",
      metadata: results,
    });

    return new Response(JSON.stringify({ success: true, results }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (error) {
    console.error("Billing charge error:", error);
    return new Response(JSON.stringify({ error: String(error) }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
