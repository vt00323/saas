import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const RATE_LIMIT = 10;
const RATE_WINDOW_MS = 60_000;
const MP_TIMEOUT_MS = 8000;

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

async function checkRateLimit(supabase: any, key: string): Promise<boolean> {
  const now = new Date();
  const resetAt = new Date(now.getTime() + RATE_WINDOW_MS);
  const { data } = await supabase.from("rate_limits").select("count, reset_at").eq("key", key).maybeSingle();
  if (!data || new Date(data.reset_at) < now) {
    await supabase.from("rate_limits").upsert({ key, count: 1, reset_at: resetAt.toISOString() }, { onConflict: "key" });
    return true;
  }
  const newCount = data.count + 1;
  await supabase.from("rate_limits").update({ count: newCount }).eq("key", key);
  return newCount <= RATE_LIMIT;
}

function sanitizeString(str: string, maxLen = 200): string {
  return str.replace(/[<>&"'`\\\/\x00-\x1f]/g, "").trim().slice(0, maxLen);
}

async function getActiveIntegration(supabase: any, barbershopId: string) {
  const cacheKey = `mp_integration:${barbershopId}`;
  const cached = getCached<any>(cacheKey);
  if (cached) return cached;
  const { data } = await supabase.from("integrations").select("config, status")
    .eq("barbershop_id", barbershopId).eq("type", "mercado_pago").eq("status", "active").maybeSingle();
  if (data) setCache(cacheKey, data);
  return data;
}

async function logPayment(supabase: any, entry: Record<string, unknown>) {
  try { await supabase.from("payment_logs").insert(entry); } catch (e) { console.error("payment_logs insert error:", e); }
}

async function logRequest(supabase: any, endpoint: string, statusCode: number, startTime: number, barbershopId?: string, ip?: string) {
  try {
    await supabase.rpc("log_request", {
      _endpoint: endpoint, _method: "POST", _status_code: statusCode,
      _response_time_ms: Date.now() - startTime,
      _barbershop_id: barbershopId || null, _ip: ip || null,
    });
  } catch (_) { /* non-blocking */ }
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  const startTime = Date.now();
  const clientIp = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || null;
  let barbershopId: string | undefined;

  try {
    const body = await req.json();
    const {
      payment_method, amount, product_description, client_name, client_phone,
      appointment_id, card_token, installments, issuer_id, barbershop_id,
    } = body;
    barbershopId = barbershop_id;

    if (!payment_method || !amount || !product_description || !client_name) {
      return respond(400, { error: "Campos obrigatórios faltando" });
    }
    if (!barbershop_id || !UUID_REGEX.test(barbershop_id)) {
      return respond(400, { error: "barbershop_id inválido" });
    }
    if (appointment_id && !UUID_REGEX.test(appointment_id)) {
      return respond(400, { error: "appointment_id inválido" });
    }
    const numAmount = Number(amount);
    if (isNaN(numAmount) || numAmount <= 0 || numAmount > 999999) {
      return respond(400, { error: "Valor inválido" });
    }
    const validMethods = ["pix", "cartao", "debito", "dinheiro"];
    if (!validMethods.includes(payment_method)) {
      return respond(400, { error: "Método de pagamento inválido" });
    }

    const safeClientName = sanitizeString(client_name, 100);
    const safeDescription = sanitizeString(product_description, 200);
    const safeClientPhone = client_phone ? sanitizeString(client_phone, 20) : null;

    const supabase = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);

    const rateLimitKey = safeClientPhone ? `payment:${barbershop_id}:${safeClientPhone}` : `payment:${barbershop_id}`;
    const allowed = await checkRateLimit(supabase, rateLimitKey);
    if (!allowed) {
      await logRequest(supabase, "mercadopago-payment", 429, startTime, barbershopId, clientIp);
      return respond(429, { error: "Muitas requisições. Tente novamente em breve." });
    }

    if (payment_method === "pix" && safeClientPhone) {
      const { data: pendingPix } = await supabase.from("pedidos").select("id")
        .eq("status", "pendente").eq("client_phone", safeClientPhone)
        .eq("barbershop_id", barbershop_id)
        .gte("created_at", new Date(Date.now() - 30 * 60 * 1000).toISOString());
      if (pendingPix && pendingPix.length >= 3) {
        await logPayment(supabase, {
          barbershop_id, amount: numAmount, method: "pix", status: "blocked", source: "antifraud",
          metadata: { reason: "pix_abuse", pending_count: pendingPix.length, phone: safeClientPhone },
        });
        await logRequest(supabase, "mercadopago-payment", 429, startTime, barbershopId, clientIp);
        return respond(429, { error: "Limite de pagamentos Pix pendentes atingido." });
      }
    }

    const { data: shop } = await supabase.from("barbershops").select("id, is_active, deleted_at")
      .eq("id", barbershop_id).maybeSingle();
    if (!shop || !shop.is_active || shop.deleted_at) {
      await logRequest(supabase, "mercadopago-payment", 404, startTime, barbershopId, clientIp);
      return respond(404, { error: "Barbearia não encontrada ou inativa" });
    }

    if (appointment_id) {
      const { data: existing } = await supabase.from("pedidos").select("id")
        .eq("appointment_id", appointment_id).eq("barbershop_id", barbershop_id).eq("status", "pago").maybeSingle();
      if (existing) {
        await logRequest(supabase, "mercadopago-payment", 409, startTime, barbershopId, clientIp);
        return respond(409, { error: "Já existe um pagamento aprovado para este agendamento" });
      }
    }

    const integration = await getActiveIntegration(supabase, barbershop_id);
    const MP_TOKEN = integration?.config?.access_token || null;
    if (!MP_TOKEN && payment_method !== "dinheiro") {
      await logRequest(supabase, "mercadopago-payment", 403, startTime, barbershopId, clientIp);
      return respond(403, { error: "Integração com Mercado Pago não configurada para esta barbearia." });
    }

    const payerEmail = `cliente_${barbershop_id.substring(0, 8)}@pagamento.local`;

    let paymentData: Record<string, unknown> = {};
    let pedidoStatus = "pendente";
    let paymentId: string | null = null;
    let pixQrCode: string | null = null;
    let pixQrCodeText: string | null = null;

    if (payment_method === "pix") {
      const expirationDate = new Date();
      expirationDate.setMinutes(expirationDate.getMinutes() + 30);
      const mpResponse = await fetchWithRetry("https://api.mercadopago.com/v1/payments", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${MP_TOKEN}`, "Content-Type": "application/json",
          "X-Idempotency-Key": crypto.randomUUID(),
        },
        body: JSON.stringify({
          transaction_amount: numAmount, description: safeDescription, payment_method_id: "pix",
          payer: { first_name: safeClientName, email: payerEmail },
          date_of_expiration: expirationDate.toISOString(),
          metadata: { barbershop_id, appointment_id: appointment_id || null },
        }),
      });
      const mpData = await mpResponse.json();
      if (!mpResponse.ok) {
        await logPayment(supabase, { barbershop_id, amount: numAmount, method: "pix", status: "error", source: "payment", metadata: { mp_status: mpResponse.status, error: mpData } });
        await logRequest(supabase, "mercadopago-payment", 500, startTime, barbershopId, clientIp);
        return respond(500, { error: "Erro ao criar pagamento Pix", details: mpData });
      }
      paymentId = String(mpData.id);
      pixQrCode = mpData.point_of_interaction?.transaction_data?.qr_code_base64 || null;
      pixQrCodeText = mpData.point_of_interaction?.transaction_data?.qr_code || null;
      paymentData = { payment_id: paymentId, pix_qr_code: pixQrCode, pix_qr_code_text: pixQrCodeText, expiration: expirationDate.toISOString() };
    } else if (payment_method === "cartao" || payment_method === "debito") {
      if (!card_token || typeof card_token !== "string" || card_token.length < 10) {
        await logRequest(supabase, "mercadopago-payment", 400, startTime, barbershopId, clientIp);
        return respond(400, { error: "Token do cartão inválido" });
      }
      const isDebit = payment_method === "debito";
      const mpBody = {
        transaction_amount: numAmount, description: safeDescription,
        payment_method_id: isDebit ? "debit_card" : "credit_card",
        token: card_token, installments: isDebit ? 1 : Number(installments || 1),
        issuer_id: issuer_id || undefined,
        payer: { first_name: safeClientName, email: payerEmail },
        metadata: { barbershop_id, appointment_id: appointment_id || null },
      };
      const mpResponse = await fetchWithRetry("https://api.mercadopago.com/v1/payments", {
        method: "POST",
        headers: { Authorization: `Bearer ${MP_TOKEN}`, "Content-Type": "application/json", "X-Idempotency-Key": crypto.randomUUID() },
        body: JSON.stringify(mpBody),
      });
      const mpData = await mpResponse.json();
      if (!mpResponse.ok) {
        await logPayment(supabase, { barbershop_id, amount: numAmount, method: payment_method, status: "error", source: "payment", metadata: { mp_status: mpResponse.status, error: mpData } });
        await logRequest(supabase, "mercadopago-payment", 500, startTime, barbershopId, clientIp);
        return respond(500, { error: "Erro ao processar cartão", details: mpData });
      }
      paymentId = String(mpData.id);
      if (mpData.status === "approved") pedidoStatus = "pago";
      else if (mpData.status === "rejected") pedidoStatus = "recusado";
      paymentData = { payment_id: paymentId, mp_status: mpData.status, status_detail: mpData.status_detail };
    }

    const { data: pedido, error: insertError } = await supabase.from("pedidos").insert({
      barbershop_id, appointment_id: appointment_id || null,
      client_name: safeClientName, client_phone: safeClientPhone,
      product_description: safeDescription, amount: numAmount,
      payment_method, payment_id: paymentId,
      pix_qr_code: pixQrCode, pix_qr_code_text: pixQrCodeText,
      status: pedidoStatus, paid_at: pedidoStatus === "pago" ? new Date().toISOString() : null,
    }).select("id").single();

    if (insertError) {
      await logRequest(supabase, "mercadopago-payment", 500, startTime, barbershopId, clientIp);
      return respond(500, { error: "Erro ao salvar pedido" });
    }

    await logPayment(supabase, {
      barbershop_id, pedido_id: pedido.id, amount: numAmount,
      method: payment_method, status: pedidoStatus, source: "payment",
      metadata: { payment_id: paymentId },
    });

    await logRequest(supabase, "mercadopago-payment", 200, startTime, barbershopId, clientIp);

    return respond(200, { pedido_id: pedido.id, status: pedidoStatus, ...paymentData });
  } catch (err) {
    console.error("Unexpected error:", err);
    const supabase = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
    await logRequest(supabase, "mercadopago-payment", 500, startTime, barbershopId, clientIp);
    return respond(500, { error: "Erro interno do servidor" });
  }

  function respond(status: number, body: Record<string, unknown>) {
    return new Response(JSON.stringify(body), {
      status, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
