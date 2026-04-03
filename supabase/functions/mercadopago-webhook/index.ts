import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

const MP_TIMEOUT_MS = 8000;

// --- In-memory cache (TTL 5min) ---
const cache = new Map<string, { data: unknown; expiresAt: number }>();
const CACHE_TTL_MS = 5 * 60 * 1000;

function getCached<T>(key: string): T | null {
  const entry = cache.get(key);
  if (!entry || Date.now() > entry.expiresAt) { cache.delete(key); return null; }
  return entry.data as T;
}
function setCache(key: string, data: unknown): void {
  cache.set(key, { data, expiresAt: Date.now() + CACHE_TTL_MS });
}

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
      console.warn(`MP fetch attempt ${i + 1} failed, retrying...`);
    }
  }
  throw new Error("fetchWithRetry exhausted");
}

async function verifyWebhookSignature(req: Request, body: string): Promise<boolean> {
  const secret = Deno.env.get("MP_WEBHOOK_SECRET");
  if (!secret) {
    console.warn("MP_WEBHOOK_SECRET not configured — skipping signature verification");
    return true;
  }

  const xSignature = req.headers.get("x-signature");
  const xRequestId = req.headers.get("x-request-id");

  if (!xSignature || !xRequestId) {
    console.error("Missing x-signature or x-request-id headers");
    return false;
  }

  const parts: Record<string, string> = {};
  for (const part of xSignature.split(",")) {
    const [key, ...valueParts] = part.trim().split("=");
    parts[key] = valueParts.join("=");
  }

  const ts = parts["ts"];
  const v1 = parts["v1"];

  if (!ts || !v1) {
    console.error("Invalid x-signature format");
    return false;
  }

  let dataId = "";
  try {
    const parsed = JSON.parse(body);
    dataId = parsed?.data?.id ? String(parsed.data.id) : "";
  } catch { /* ignore */ }

  const manifest = `id:${dataId};request-id:${xRequestId};ts:${ts};`;

  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw", encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" }, false, ["sign"]
  );
  const signature = await crypto.subtle.sign("HMAC", key, encoder.encode(manifest));
  const computedHash = Array.from(new Uint8Array(signature))
    .map((b) => b.toString(16).padStart(2, "0")).join("");

  if (computedHash !== v1) {
    console.error("Webhook signature mismatch");
    return false;
  }
  return true;
}

async function isAlreadyProcessed(supabase: any, paymentId: string, action: string): Promise<boolean> {
  const { data } = await supabase
    .from("webhook_events").select("id")
    .eq("payment_id", String(paymentId)).eq("action", action).maybeSingle();
  return !!data;
}

async function markAsProcessed(supabase: any, paymentId: string, action: string): Promise<void> {
  await supabase.from("webhook_events")
    .upsert({ payment_id: String(paymentId), action }, { onConflict: "payment_id,action", ignoreDuplicates: true });
}

async function getActiveIntegration(supabase: any, barbershopId: string) {
  const cacheKey = `mp_integration:${barbershopId}`;
  const cached = getCached<any>(cacheKey);
  if (cached) return cached;

  const { data } = await supabase
    .from("integrations")
    .select("config, status")
    .eq("barbershop_id", barbershopId)
    .eq("type", "mercado_pago")
    .eq("status", "active")
    .maybeSingle();

  if (data) setCache(cacheKey, data);
  return data;
}

async function logPayment(supabase: any, entry: Record<string, unknown>) {
  try {
    await supabase.from("payment_logs").insert(entry);
  } catch (e) {
    console.error("payment_logs insert error:", e);
  }
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const bodyText = await req.text();

    const signatureValid = await verifyWebhookSignature(req, bodyText);
    if (!signatureValid) {
      console.error("Webhook signature invalid", {
        x_signature: req.headers.get("x-signature"),
        x_request_id: req.headers.get("x-request-id"),
        body_preview: bodyText.substring(0, 200),
      });
      return new Response(JSON.stringify({ error: "Invalid signature" }), {
        status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const body = JSON.parse(bodyText);
    console.log("Webhook received, type:", body.type, "action:", body.action);

    if (body.type !== "payment" && body.action !== "payment.updated" && body.action !== "payment.created") {
      return new Response(JSON.stringify({ ok: true }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const paymentId = body.data?.id;
    if (!paymentId) {
      return new Response(JSON.stringify({ ok: true }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
    );

    const actionKey = body.action || "payment";
    if (await isAlreadyProcessed(supabase, String(paymentId), actionKey)) {
      console.log("Duplicate webhook ignored for payment:", paymentId);
      return new Response(JSON.stringify({ ok: true, message: "Already processed" }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    await markAsProcessed(supabase, String(paymentId), actionKey);

    const { data: pedido } = await supabase
      .from("pedidos")
      .select("id, barbershop_id, status")
      .eq("payment_id", String(paymentId))
      .maybeSingle();

    if (!pedido) {
      console.log("No pedido found for payment_id:", paymentId);
      return new Response(JSON.stringify({ ok: true, message: "No matching pedido" }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (pedido.status === "pago" || pedido.status === "cancelado") {
      return new Response(JSON.stringify({ ok: true, message: "Already in final state" }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const integration = await getActiveIntegration(supabase, pedido.barbershop_id);
    const MP_TOKEN = integration?.config?.access_token || null;

    if (!MP_TOKEN) {
      console.error("No active integration for barbershop:", pedido.barbershop_id);
      return new Response(JSON.stringify({ error: "Integração não configurada" }), {
        status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Verify payment status with MP API (with timeout + retry)
    const mpResponse = await fetchWithRetry(`https://api.mercadopago.com/v1/payments/${paymentId}`, {
      headers: { Authorization: `Bearer ${MP_TOKEN}` },
    });

    if (!mpResponse.ok) {
      console.error("Failed to verify payment with MP:", mpResponse.status);
      return new Response(JSON.stringify({ error: "Failed to verify" }), {
        status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const mpPayment = await mpResponse.json();
    const mpStatus = mpPayment.status;

    let newStatus: string | null = null;
    if (mpStatus === "approved") newStatus = "pago";
    else if (mpStatus === "rejected") newStatus = "recusado";
    else if (mpStatus === "cancelled" || mpStatus === "expired") newStatus = "expirado";

    // Anti-fraud: track payment failures
    if (mpStatus === "rejected") {
      // Count recent failures for this barbershop
      const { data: recentFailures } = await supabase
        .from("payment_logs")
        .select("id")
        .eq("barbershop_id", pedido.barbershop_id)
        .eq("status", "recusado")
        .gte("created_at", new Date(Date.now() - 60 * 60 * 1000).toISOString());

      if (recentFailures && recentFailures.length >= 3) {
        await supabase.from("security_logs").insert({
          barbershop_id: pedido.barbershop_id,
          action: "multiple_payment_failures",
          resource: "payments",
          status: "flagged",
          metadata: { count: recentFailures.length, payment_id: paymentId },
        });
      }
    }

    if (!newStatus) {
      return new Response(JSON.stringify({ ok: true, message: "Status not actionable" }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const updateData: Record<string, unknown> = { status: newStatus };
    if (newStatus === "pago") {
      updateData.paid_at = new Date().toISOString();
    }

    const { error } = await supabase
      .from("pedidos").update(updateData).eq("id", pedido.id);

    if (error) console.error("Update error:", error);

    // Log webhook status change
    await logPayment(supabase, {
      barbershop_id: pedido.barbershop_id,
      pedido_id: pedido.id,
      amount: 0,
      method: "webhook",
      status: newStatus,
      source: "webhook",
      metadata: { mp_status: mpStatus, payment_id: paymentId },
    });

    console.log(`Pedido ${pedido.id} updated to ${newStatus}`);

    // Check if this payment is related to a billing invoice (SaaS subscription)
    if (newStatus === "pago") {
      const { data: invoice } = await supabase
        .from("billing_invoices")
        .select("id, barbershop_id")
        .eq("payment_id", String(paymentId))
        .in("status", ["pending", "awaiting_payment", "overdue"])
        .maybeSingle();

      if (invoice) {
        await supabase.rpc("confirm_billing_payment", {
          _barbershop_id: invoice.barbershop_id,
          _invoice_id: invoice.id,
          _payment_id: String(paymentId),
        });
        console.log(`Billing payment confirmed for ${invoice.barbershop_id}`);
      }
    }

    return new Response(JSON.stringify({ ok: true }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (err) {
    console.error("Webhook error:", err);
    return new Response(JSON.stringify({ error: "Internal error" }), {
      status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
