import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

const WORKER_ID = `worker-${crypto.randomUUID().slice(0, 8)}`;
const BATCH_SIZE = 10;
const JOB_TIMEOUT_MS = 15000;

// --- Simple in-memory cache for integrations/configs ---
const cache = new Map<string, { data: unknown; expiresAt: number }>();
const CACHE_TTL_MS = 5 * 60 * 1000; // 5 minutes

function getCached<T>(key: string): T | null {
  const entry = cache.get(key);
  if (!entry || Date.now() > entry.expiresAt) {
    cache.delete(key);
    return null;
  }
  return entry.data as T;
}

function setCache(key: string, data: unknown): void {
  cache.set(key, { data, expiresAt: Date.now() + CACHE_TTL_MS });
}

// --- Job Handlers ---

async function handleWhatsappEvent(supabase: ReturnType<typeof createClient>, payload: Record<string, unknown>): Promise<void> {
  const { barbershop_id, event_type, event_payload } = payload;
  if (!barbershop_id || !event_type) throw new Error("Missing barbershop_id or event_type");

  // Get integration config (cached)
  const cacheKey = `whatsapp:${barbershop_id}`;
  let integration = getCached<{ config: Record<string, unknown> }>(cacheKey);
  
  if (!integration) {
    const { data } = await supabase
      .from("integrations")
      .select("config, status")
      .eq("barbershop_id", barbershop_id)
      .eq("type", "evolution_api")
      .eq("status", "active")
      .maybeSingle();
    
    if (!data) throw new Error(`No active WhatsApp integration for ${barbershop_id}`);
    integration = data;
    setCache(cacheKey, data);
  }

  const config = integration.config as Record<string, string>;
  const { server_url, instance_name, api_key } = config;
  if (!server_url || !instance_name || !api_key) throw new Error("Incomplete WhatsApp config");

  const eventData = event_payload as Record<string, unknown>;
  const phone = eventData?.phone as string;
  const message = eventData?.message as string;

  if (!phone || !message) throw new Error("Missing phone or message in payload");

  const baseUrl = server_url.replace(/\/$/, "");
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), JOB_TIMEOUT_MS);

  try {
    const res = await fetch(`${baseUrl}/message/sendText/${instance_name}`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        apikey: api_key,
      },
      body: JSON.stringify({
        number: phone,
        text: message,
      }),
      signal: controller.signal,
    });

    clearTimeout(timer);

    if (!res.ok) {
      const errorText = await res.text().catch(() => "unknown");
      throw new Error(`WhatsApp API ${res.status}: ${errorText}`);
    }

    // Update event status
    if (eventData?.event_id) {
      await supabase
        .from("whatsapp_events")
        .update({ status: "sent" })
        .eq("id", eventData.event_id);
    }
  } catch (err) {
    clearTimeout(timer);
    // Update event status to failed
    if (eventData?.event_id) {
      await supabase
        .from("whatsapp_events")
        .update({ status: "failed", error_message: String(err) })
        .eq("id", eventData.event_id);
    }
    throw err;
  }
}

async function handleWebhookVerification(supabase: ReturnType<typeof createClient>, payload: Record<string, unknown>): Promise<void> {
  const { payment_id, barbershop_id } = payload;
  if (!payment_id || !barbershop_id) throw new Error("Missing payment_id or barbershop_id");

  // Get MP integration (cached)
  const cacheKey = `mp:${barbershop_id}`;
  let integration = getCached<{ config: Record<string, unknown> }>(cacheKey);

  if (!integration) {
    const { data } = await supabase
      .from("integrations")
      .select("config, status")
      .eq("barbershop_id", barbershop_id)
      .eq("type", "mercado_pago")
      .eq("status", "active")
      .maybeSingle();

    if (!data) throw new Error(`No active MP integration for ${barbershop_id}`);
    integration = data;
    setCache(cacheKey, data);
  }

  const MP_TOKEN = (integration.config as Record<string, string>)?.access_token;
  if (!MP_TOKEN) throw new Error("No access_token in integration config");

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), JOB_TIMEOUT_MS);

  try {
    const res = await fetch(`https://api.mercadopago.com/v1/payments/${payment_id}`, {
      headers: { Authorization: `Bearer ${MP_TOKEN}` },
      signal: controller.signal,
    });
    clearTimeout(timer);

    if (!res.ok) throw new Error(`MP API ${res.status}`);

    const mpPayment = await res.json();
    const mpStatus = mpPayment.status;

    let newStatus: string | null = null;
    if (mpStatus === "approved") newStatus = "pago";
    else if (mpStatus === "rejected") newStatus = "recusado";
    else if (mpStatus === "cancelled" || mpStatus === "expired") newStatus = "expirado";

    if (newStatus) {
      const updateData: Record<string, unknown> = { status: newStatus };
      if (newStatus === "pago") updateData.paid_at = new Date().toISOString();

      await supabase
        .from("pedidos")
        .update(updateData)
        .eq("payment_id", String(payment_id))
        .eq("barbershop_id", barbershop_id);
    }
  } catch (err) {
    clearTimeout(timer);
    throw err;
  }
}

async function handleAntiFraudCheck(supabase: ReturnType<typeof createClient>, payload: Record<string, unknown>): Promise<void> {
  const { user_id, barbershop_id, check_type } = payload;

  if (check_type === "decay_scores") {
    await supabase.rpc("decay_risk_scores");
    return;
  }

  if (check_type === "system_alerts") {
    await supabase.rpc("check_system_alerts");
    return;
  }

  if (!user_id) throw new Error("Missing user_id");

  // Check recent activity patterns
  const thirtyMinAgo = new Date(Date.now() - 30 * 60 * 1000).toISOString();

  const { data: recentCancels } = await supabase
    .from("security_logs")
    .select("id")
    .eq("user_id", user_id)
    .eq("action", "cancel_appointment")
    .eq("status", "success")
    .gte("created_at", thirtyMinAgo);

  if (recentCancels && recentCancels.length >= 5) {
    await supabase.rpc("increment_risk", {
      _user_id: user_id,
      _points: 3,
      _reason: "excessive_cancellations_30min",
      _barbershop_id: barbershop_id || null,
    });
  }

  // Run decision engine after risk analysis
  const { data: decision } = await supabase.rpc("evaluate_risk_and_act", {
    _user_id: user_id,
    _barbershop_id: barbershop_id || null,
    _context: check_type || "antifraud_check",
  });

  if (decision?.action === "block" && barbershop_id) {
    await supabase.rpc("increment_tenant_risk", {
      _barbershop_id: barbershop_id,
      _points: 1,
      _reason: "user_blocked_in_tenant",
    });
  }

  console.log(`Antifraud decision for ${user_id}: ${JSON.stringify(decision)}`);
}

async function handleBillingPayment(supabase: ReturnType<typeof createClient>, payload: Record<string, unknown>): Promise<void> {
  const { barbershop_id, invoice_id, amount, idempotency_key, tenant_name } = payload;
  if (!barbershop_id || !invoice_id) throw new Error("Missing barbershop_id or invoice_id");

  // Get owner's PIX key from billing_subscriptions
  const { data: sub } = await supabase
    .from("billing_subscriptions")
    .select("pix_key, pix_qr_code")
    .eq("barbershop_id", barbershop_id)
    .maybeSingle();

  // For now, generate a pending invoice with PIX info.
  // In production, this would call Mercado Pago API to create a charge.
  // The payment confirmation comes via webhook or manual owner action.
  
  if (sub?.pix_key) {
    await supabase.from("billing_invoices").update({
      status: "awaiting_payment",
      payment_method: "pix",
      metadata: { pix_key: sub.pix_key, tenant_name, idempotency_key },
    }).eq("id", invoice_id);
  } else {
    // No payment method configured, mark as awaiting manual
    await supabase.from("billing_invoices").update({
      status: "awaiting_payment",
      metadata: { tenant_name, note: "No payment method configured" },
    }).eq("id", invoice_id);
  }

  console.log(`Billing invoice ${invoice_id} created for ${tenant_name} - R$ ${amount}`);
}

async function handleBillingNotification(supabase: ReturnType<typeof createClient>, payload: Record<string, unknown>): Promise<void> {
  const { barbershop_id, event: eventType, message } = payload;
  if (!barbershop_id || !message) return;

  // Get admin phone for the barbershop
  const { data: settings } = await supabase
    .from("barbershop_settings")
    .select("whatsapp, phone")
    .eq("barbershop_id", barbershop_id)
    .maybeSingle();

  const phone = settings?.whatsapp || settings?.phone;
  if (!phone) {
    console.log(`No phone for billing notification to ${barbershop_id}`);
    return;
  }

  // Enqueue WhatsApp message
  await supabase.from("job_queue").insert({
    job_type: "whatsapp_send",
    barbershop_id,
    priority: 8,
    payload: {
      barbershop_id,
      event_type: "billing_notification",
      event_payload: { phone, message: `💰 ${message}` },
    },
  });
}

// --- Job Router ---
const JOB_HANDLERS: Record<string, (supabase: ReturnType<typeof createClient>, payload: Record<string, unknown>) => Promise<void>> = {
  whatsapp_send: handleWhatsappEvent,
  webhook_verify: handleWebhookVerification,
  antifraud_check: handleAntiFraudCheck,
  process_billing_payment: handleBillingPayment,
  billing_notification: handleBillingNotification,
};

// --- Main Worker ---
Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  const startTime = Date.now();

  try {
    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
    );

    // Release stuck jobs first
    await supabase.rpc("release_stuck_jobs");

    // Dequeue batch
    const { data: jobs, error: dequeueError } = await supabase.rpc("dequeue_jobs", {
      _worker_id: WORKER_ID,
      _batch_size: BATCH_SIZE,
    });

    if (dequeueError) {
      console.error("Dequeue error:", dequeueError);
      await logReq(supabase, 500, startTime);
      return new Response(JSON.stringify({ error: "Dequeue failed" }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (!jobs || jobs.length === 0) {
      await logReq(supabase, 200, startTime);
      return new Response(JSON.stringify({ processed: 0, message: "No jobs" }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    let processed = 0;
    let failed = 0;

    for (const job of jobs) {
      const handler = JOB_HANDLERS[job.job_type];
      if (!handler) {
        await supabase.rpc("fail_job", { _job_id: job.id, _error: `Unknown job type: ${job.job_type}` });
        failed++;
        continue;
      }

      try {
        await handler(supabase, job.payload);
        await supabase.rpc("complete_job", { _job_id: job.id });
        processed++;
      } catch (err) {
        console.error(`Job ${job.id} (${job.job_type}) failed:`, err);
        await supabase.rpc("fail_job", { _job_id: job.id, _error: String(err) });
        failed++;
      }
    }

    console.log(`Worker ${WORKER_ID}: processed=${processed}, failed=${failed}`);
    await logReq(supabase, 200, startTime, { processed, failed, total: jobs.length });

    return new Response(
      JSON.stringify({ worker: WORKER_ID, processed, failed, total: jobs.length }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (err) {
    console.error("Worker error:", err);
    try {
      const supabase = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
      await logReq(supabase, 500, startTime);
    } catch (_) {}
    return new Response(JSON.stringify({ error: "Worker failed" }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});

async function logReq(supabase: ReturnType<typeof createClient>, status: number, startTime: number, meta?: Record<string, unknown>) {
  try {
    await supabase.rpc("log_request", {
      _endpoint: "job-worker", _method: "POST", _status_code: status,
      _response_time_ms: Date.now() - startTime, _metadata: meta ? JSON.stringify(meta) : "{}",
    });
  } catch (_) {}
}
