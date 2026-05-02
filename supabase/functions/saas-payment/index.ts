import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/i;

function respond(status: number, body: Record<string, unknown>) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

// --- Helper: Authenticate user and return user object ---
async function authenticateUser(req: Request, supabaseUrl: string) {
  const authHeader = req.headers.get("Authorization");
  if (!authHeader?.startsWith("Bearer ")) return null;

  const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
  if (!anonKey) return null;

  const supabaseAuth = createClient(supabaseUrl, anonKey, {
    global: { headers: { Authorization: authHeader } },
  });
  const { data: { user }, error } = await supabaseAuth.auth.getUser();
  if (error || !user) return null;
  return user;
}

// --- Helper: Check if user is admin/owner of barbershop ---
async function checkBarbershopAdmin(supabase: any, userId: string, barbershopId: string): Promise<boolean> {
  const { data } = await supabase.rpc("is_barbershop_admin", {
    _user_id: userId,
    _barbershop_id: barbershopId,
  });
  return !!data;
}

// --- Helper: Check if user is global owner ---
async function checkIsOwner(supabase: any, userId: string): Promise<boolean> {
  const { data } = await supabase.rpc("is_owner", { _user_id: userId });
  return !!data;
}

// --- Helper: Log billing audit event ---
async function logBillingAudit(supabase: any, params: {
  event_type: string;
  description: string;
  actor_id?: string;
  barbershop_id?: string;
  severity?: string;
  metadata?: Record<string, unknown>;
}) {
  try {
    await supabase.from("owner_logs").insert({
      event_type: params.event_type,
      description: params.description,
      severity: params.severity || "info",
      actor: params.actor_id ? "user" : "system",
      actor_id: params.actor_id || null,
      barbershop_id: params.barbershop_id || null,
      metadata: params.metadata || {},
    });
  } catch (e) {
    console.error("Audit log error:", e);
  }
}

function getValidPayerEmail(candidate: unknown, fallbackKey: string) {
  const normalized = typeof candidate === "string" ? candidate.trim().toLowerCase() : "";
  if (EMAIL_REGEX.test(normalized)) {
    return normalized.slice(0, 254);
  }

  const safeKey = fallbackKey
    .toLowerCase()
    .replace(/[^a-z0-9_-]/g, "")
    .slice(0, 64) || crypto.randomUUID().slice(0, 8);

  return `${safeKey}@example.com`;
}

function getMercadoPagoError(payload: any, fallback: string) {
  return payload?.cause?.[0]?.description || payload?.message || fallback;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");

    if (!supabaseUrl || !serviceRoleKey) {
      return respond(500, { error: "Server configuration error" });
    }

    const body = await req.json();
    const { action } = body;

    const supabase = createClient(supabaseUrl, serviceRoleKey);

    // ============================================================
    // ACTION: configure - Owner saves their MP Access Token
    // ============================================================
    if (action === "configure") {
      const user = await authenticateUser(req, supabaseUrl);
      if (!user) return respond(401, { error: "Unauthorized" });

      const isOwner = await checkIsOwner(supabase, user.id);
      if (!isOwner) return respond(403, { error: "Apenas o owner pode configurar" });

      const { access_token, public_key } = body;
      if (!access_token || typeof access_token !== "string" || access_token.trim().length < 10) {
        return respond(400, { error: "Access Token inválido" });
      }

      // Validate token with MP
      const mpRes = await fetch("https://api.mercadopago.com/users/me", {
        headers: { Authorization: `Bearer ${access_token.trim()}` },
      });
      if (!mpRes.ok) {
        await mpRes.text();
        return respond(400, { error: "Access Token inválido no Mercado Pago" });
      }
      const mpUser = await mpRes.json();

      await supabase.from("owner_settings").upsert(
        { key: "saas_mp_access_token", value: JSON.stringify(access_token.trim()), updated_at: new Date().toISOString() },
        { onConflict: "key" }
      );
      await supabase.from("owner_settings").upsert(
        { key: "saas_mp_nickname", value: JSON.stringify(mpUser.nickname || mpUser.email || ""), updated_at: new Date().toISOString() },
        { onConflict: "key" }
      );

      if (public_key && typeof public_key === "string" && public_key.trim().length > 5) {
        await supabase.from("owner_settings").upsert(
          { key: "saas_mp_public_key", value: JSON.stringify(public_key.trim()), updated_at: new Date().toISOString() },
          { onConflict: "key" }
        );
      }

      await logBillingAudit(supabase, {
        event_type: "saas_mp_configured",
        description: `Mercado Pago SaaS configurado: ${mpUser.nickname || mpUser.email}`,
        actor_id: user.id,
        metadata: { nickname: mpUser.nickname, email: mpUser.email },
      });

      return respond(200, {
        success: true,
        mp_user: { nickname: mpUser.nickname, email: mpUser.email },
      });
    }

    // ============================================================
    // ACTION: status - Check if SaaS MP is configured (owner only)
    // ============================================================
    if (action === "status") {
      const user = await authenticateUser(req, supabaseUrl);
      if (!user) return respond(401, { error: "Unauthorized" });

      const isOwner = await checkIsOwner(supabase, user.id);
      if (!isOwner) return respond(403, { error: "Acesso restrito ao owner" });

      const { data: tokenSetting } = await supabase
        .from("owner_settings").select("value").eq("key", "saas_mp_access_token").maybeSingle();
      const { data: nicknameSetting } = await supabase
        .from("owner_settings").select("value").eq("key", "saas_mp_nickname").maybeSingle();
      const { data: publicKeySetting } = await supabase
        .from("owner_settings").select("value").eq("key", "saas_mp_public_key").maybeSingle();

      const configured = !!tokenSetting?.value && String(tokenSetting.value).replace(/"/g, "").length > 10;
      const nickname = nicknameSetting?.value ? String(nicknameSetting.value).replace(/"/g, "") : null;
      const publicKey = publicKeySetting?.value ? String(publicKeySetting.value).replace(/"/g, "") : null;
      const hasPublicKey = !!publicKey && publicKey.length > 5;

      return respond(200, { configured, nickname, has_public_key: hasPublicKey, public_key: hasPublicKey ? publicKey : null });
    }

    // ============================================================
    // ACTION: disconnect - Remove SaaS MP token (owner only)
    // ============================================================
    if (action === "disconnect") {
      const user = await authenticateUser(req, supabaseUrl);
      if (!user) return respond(401, { error: "Unauthorized" });

      const isOwner = await checkIsOwner(supabase, user.id);
      if (!isOwner) return respond(403, { error: "Apenas o owner" });

      await supabase.from("owner_settings").upsert(
        { key: "saas_mp_access_token", value: JSON.stringify(""), updated_at: new Date().toISOString() },
        { onConflict: "key" }
      );
      await supabase.from("owner_settings").upsert(
        { key: "saas_mp_nickname", value: JSON.stringify(""), updated_at: new Date().toISOString() },
        { onConflict: "key" }
      );
      await supabase.from("owner_settings").upsert(
        { key: "saas_mp_public_key", value: JSON.stringify(""), updated_at: new Date().toISOString() },
        { onConflict: "key" }
      );

      await logBillingAudit(supabase, {
        event_type: "saas_mp_disconnected",
        description: "Mercado Pago SaaS desconectado",
        actor_id: user.id,
        severity: "warning",
      });

      return respond(200, { success: true });
    }

    // ============================================================
    // ACTION: create_payment - Create PIX payment for SaaS plan
    // ============================================================
    if (action === "create_payment") {
      const { plan_name, amount, payer_name, payer_email } = body;

      if (!plan_name || !amount || !payer_name) {
        return respond(400, { error: "Campos obrigatórios: plan_name, amount, payer_name" });
      }

      const numAmount = Number(amount);
      if (isNaN(numAmount) || numAmount <= 0 || numAmount > 999999) {
        return respond(400, { error: "Valor inválido" });
      }

      const { data: tokenSetting } = await supabase
        .from("owner_settings").select("value").eq("key", "saas_mp_access_token").maybeSingle();
      const mpToken = tokenSetting?.value ? String(tokenSetting.value).replace(/"/g, "") : null;
      if (!mpToken || mpToken.length < 10) {
        return respond(503, { error: "Pagamento online não disponível no momento. Entre em contato com o suporte." });
      }

      // Rate limit
      const rlKey = `saas_payment:${payer_email || payer_name}`;
      const { data: rl } = await supabase.from("rate_limits").select("count, reset_at").eq("key", rlKey).maybeSingle();
      const now = new Date();
      if (rl && new Date(rl.reset_at) > now && rl.count >= 5) {
        return respond(429, { error: "Muitas tentativas. Aguarde alguns minutos." });
      }
      const resetAt = new Date(now.getTime() + 10 * 60 * 1000);
      await supabase.from("rate_limits").upsert(
        { key: rlKey, count: (rl && new Date(rl.reset_at) > now ? rl.count + 1 : 1), reset_at: resetAt.toISOString() },
        { onConflict: "key" }
      );

      const expirationDate = new Date();
      expirationDate.setMinutes(expirationDate.getMinutes() + 30);

      const safeName = String(payer_name).replace(/[<>&"'`\\\/\x00-\x1f]/g, "").trim().slice(0, 100);
      const safeEmail = getValidPayerEmail(payer_email, `saas_${Date.now()}`);

      const mpResponse = await fetch("https://api.mercadopago.com/v1/payments", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${mpToken}`,
          "Content-Type": "application/json",
          "X-Idempotency-Key": crypto.randomUUID(),
        },
        body: JSON.stringify({
          transaction_amount: numAmount,
          description: `Plano ${safeName} - OppsEvo SaaS`,
          payment_method_id: "pix",
          payer: { first_name: safeName, email: safeEmail },
          date_of_expiration: expirationDate.toISOString(),
          metadata: { plan_name, payer_name: safeName, type: "saas_subscription" },
        }),
      });

      const mpData = await mpResponse.json();
      if (!mpResponse.ok) {
        const providerError = getMercadoPagoError(mpData, "Erro ao gerar pagamento PIX");
        console.error("MP Error:", JSON.stringify(mpData));
        return respond(502, { error: providerError });
      }

      const paymentId = String(mpData.id);
      const pixQrCode = mpData.point_of_interaction?.transaction_data?.qr_code_base64 || null;
      const pixQrCodeText = mpData.point_of_interaction?.transaction_data?.qr_code || null;

      await logBillingAudit(supabase, {
        event_type: "saas_payment_created",
        description: `Pagamento PIX criado para plano ${plan_name}: R$ ${numAmount.toFixed(2)}`,
        metadata: { payment_id: paymentId, plan_name, amount: numAmount, payer_name: safeName },
      });

      return respond(200, {
        payment_id: paymentId,
        pix_qr_code: pixQrCode,
        pix_qr_code_text: pixQrCodeText,
        expiration: expirationDate.toISOString(),
        status: mpData.status,
      });
    }

    // ============================================================
    // ACTION: create_card_payment - Create card payment for SaaS plan
    // ============================================================
    if (action === "create_card_payment") {
      const { plan_name, amount, payer_name, payer_email, card_token, installments, doc_type, doc_number } = body;

      if (!plan_name || !amount || !payer_name || !card_token) {
        return respond(400, { error: "Campos obrigatórios: plan_name, amount, payer_name, card_token" });
      }

      const numAmount = Number(amount);
      if (isNaN(numAmount) || numAmount <= 0 || numAmount > 999999) {
        return respond(400, { error: "Valor inválido" });
      }

      const safeCardToken = String(card_token).replace(/[^a-zA-Z0-9_-]/g, "");
      if (!safeCardToken || safeCardToken.length < 10) {
        return respond(400, { error: "Token de cartão inválido" });
      }

      const { data: tokenSetting } = await supabase
        .from("owner_settings").select("value").eq("key", "saas_mp_access_token").maybeSingle();
      const mpToken = tokenSetting?.value ? String(tokenSetting.value).replace(/"/g, "") : null;
      if (!mpToken || mpToken.length < 10) {
        return respond(503, { error: "Pagamento online não disponível no momento." });
      }

      // Rate limit
      const rlKey = `saas_card:${payer_email || payer_name}`;
      const { data: rl } = await supabase.from("rate_limits").select("count, reset_at").eq("key", rlKey).maybeSingle();
      const now = new Date();
      if (rl && new Date(rl.reset_at) > now && rl.count >= 5) {
        return respond(429, { error: "Muitas tentativas. Aguarde alguns minutos." });
      }
      const resetAt = new Date(now.getTime() + 10 * 60 * 1000);
      await supabase.from("rate_limits").upsert(
        { key: rlKey, count: (rl && new Date(rl.reset_at) > now ? rl.count + 1 : 1), reset_at: resetAt.toISOString() },
        { onConflict: "key" }
      );

      const safeName = String(payer_name).replace(/[<>&"'`\\\/\x00-\x1f]/g, "").trim().slice(0, 100);
      const safeEmail = getValidPayerEmail(payer_email, `saas_${Date.now()}`);
      const safeDocType = doc_type === "CNPJ" ? "CNPJ" : "CPF";
      const safeDocNumber = doc_number ? String(doc_number).replace(/[^0-9]/g, "").slice(0, 14) : null;

      const paymentBody: Record<string, unknown> = {
        transaction_amount: numAmount,
        description: `Plano ${plan_name} - OppsEvo SaaS`,
        token: safeCardToken,
        installments: Math.max(1, Math.min(12, Number(installments) || 1)),
        payer: {
          first_name: safeName,
          email: safeEmail,
          ...(safeDocNumber ? { identification: { type: safeDocType, number: safeDocNumber } } : {}),
        },
        metadata: { plan_name, payer_name: safeName, type: "saas_subscription_card" },
      };

      const mpResponse = await fetch("https://api.mercadopago.com/v1/payments", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${mpToken}`,
          "Content-Type": "application/json",
          "X-Idempotency-Key": crypto.randomUUID(),
        },
        body: JSON.stringify(paymentBody),
      });

      const mpData = await mpResponse.json();
      if (!mpResponse.ok) {
        console.error("MP Card Error:", JSON.stringify(mpData));
        const cause = getMercadoPagoError(mpData, "Erro ao processar cartão");
        return respond(400, { error: cause, status: "rejected" });
      }

      const paymentId = String(mpData.id);
      const status = mpData.status === "approved" ? "paid" : mpData.status === "rejected" ? "rejected" : "pending";

      await logBillingAudit(supabase, {
        event_type: "saas_card_payment",
        description: `Pagamento cartão ${status} para plano ${plan_name}: R$ ${numAmount.toFixed(2)}`,
        severity: status === "paid" ? "info" : "warning",
        metadata: { payment_id: paymentId, plan_name, amount: numAmount, status, status_detail: mpData.status_detail },
      });

      return respond(200, {
        payment_id: paymentId,
        status,
        paid: status === "paid",
        status_detail: mpData.status_detail,
      });
    }

    // ============================================================
    // ACTION: check_payment - Check payment status (requires auth + tenant ownership)
    // ============================================================
    if (action === "check_payment") {
      const { payment_id, barbershop_id: bsId } = body;
      if (!payment_id) return respond(400, { error: "payment_id obrigatório" });

      const safePaymentId = String(payment_id).replace(/[^a-zA-Z0-9_-]/g, "");
      if (!safePaymentId) return respond(400, { error: "payment_id inválido" });

      // Require authentication
      const user = await authenticateUser(req, supabaseUrl);
      if (!user) return respond(401, { error: "Unauthorized" });

      // If barbershop_id provided, verify tenant ownership
      if (bsId) {
        const isAdmin = await checkBarbershopAdmin(supabase, user.id, bsId);
        const isOwner = await checkIsOwner(supabase, user.id);
        if (!isAdmin && !isOwner) return respond(403, { error: "Sem permissão para verificar este pagamento" });

        // Verify that payment_id belongs to this barbershop's invoices
        const { data: invoice } = await supabase
          .from("billing_invoices")
          .select("id")
          .eq("payment_id", safePaymentId)
          .eq("barbershop_id", bsId)
          .maybeSingle();
        if (!invoice) {
          // Also check if it's a general SaaS payment (owner only)
          if (!isOwner) return respond(403, { error: "Pagamento não pertence a este tenant" });
        }
      } else {
        // Without barbershop_id, only global owner can check
        const isOwner = await checkIsOwner(supabase, user.id);
        if (!isOwner) return respond(403, { error: "barbershop_id obrigatório" });
      }

      const { data: tokenSetting } = await supabase
        .from("owner_settings").select("value").eq("key", "saas_mp_access_token").maybeSingle();
      const mpToken = tokenSetting?.value ? String(tokenSetting.value).replace(/"/g, "") : null;
      if (!mpToken || mpToken.length < 10) {
        return respond(503, { error: "Configuração de pagamento não disponível" });
      }

      const mpRes = await fetch(`https://api.mercadopago.com/v1/payments/${safePaymentId}`, {
        headers: { Authorization: `Bearer ${mpToken}` },
      });

      if (!mpRes.ok) {
        await mpRes.text();
        return respond(500, { error: "Erro ao verificar pagamento" });
      }

      const mpData = await mpRes.json();

      // If payment is approved and linked to a billing invoice, auto-confirm
      if (mpData.status === "approved" && bsId) {
        const { data: pendingInvoice } = await supabase
          .from("billing_invoices")
          .select("id")
          .eq("payment_id", safePaymentId)
          .eq("barbershop_id", bsId)
          .in("status", ["pending", "awaiting_payment", "overdue"])
          .maybeSingle();

        if (pendingInvoice) {
          await supabase.rpc("confirm_billing_payment", {
            _barbershop_id: bsId,
            _invoice_id: pendingInvoice.id,
            _payment_id: safePaymentId,
          });

          await logBillingAudit(supabase, {
            event_type: "billing_payment_confirmed_poll",
            description: `Pagamento confirmado via polling para tenant ${bsId}`,
            actor_id: user.id,
            barbershop_id: bsId,
            metadata: { payment_id: safePaymentId, invoice_id: pendingInvoice.id },
          });
        }
      }

      return respond(200, {
        status: mpData.status,
        status_detail: mpData.status_detail,
        paid: mpData.status === "approved",
      });
    }

    // ============================================================
    // ACTION: generate_billing_pix - Generate PIX for billing invoice (tenant admin)
    // ============================================================
    if (action === "generate_billing_pix") {
      const { invoice_id, barbershop_id: bsId } = body;

      if (!invoice_id || !bsId) {
        return respond(400, { error: "invoice_id e barbershop_id obrigatórios" });
      }

      // Validate auth
      const user = await authenticateUser(req, supabaseUrl);
      if (!user) return respond(401, { error: "Unauthorized" });

      // Verify user is admin of this barbershop
      const isAdmin = await checkBarbershopAdmin(supabase, user.id, bsId);
      const isOwner = await checkIsOwner(supabase, user.id);
      if (!isAdmin && !isOwner) return respond(403, { error: "Sem permissão" });

      // Get invoice - ALWAYS cross-reference barbershop_id
      const { data: invoice } = await supabase
        .from("billing_invoices")
        .select("*")
        .eq("id", invoice_id)
        .eq("barbershop_id", bsId)
        .in("status", ["pending", "awaiting_payment", "overdue"])
        .maybeSingle();

      if (!invoice) return respond(404, { error: "Fatura não encontrada ou já paga" });

      // Check for existing active PIX on this invoice
      if (invoice.pix_qr_code && invoice.pix_qr_code_text && invoice.payment_id) {
        const { data: tokenSetting } = await supabase
          .from("owner_settings").select("value").eq("key", "saas_mp_access_token").maybeSingle();
        const mpToken = tokenSetting?.value ? String(tokenSetting.value).replace(/"/g, "") : null;

        if (mpToken && mpToken.length > 10) {
          try {
            const checkRes = await fetch(`https://api.mercadopago.com/v1/payments/${invoice.payment_id}`, {
              headers: { Authorization: `Bearer ${mpToken}` },
            });
            if (checkRes.ok) {
              const checkData = await checkRes.json();
              if (checkData.status === "pending") {
                return respond(200, {
                  payment_id: invoice.payment_id,
                  pix_qr_code: invoice.pix_qr_code,
                  pix_qr_code_text: invoice.pix_qr_code_text,
                  amount: invoice.amount,
                  status: "pending",
                  reused: true,
                });
              }
              if (checkData.status === "approved") {
                await supabase.rpc("confirm_billing_payment", {
                  _barbershop_id: bsId,
                  _invoice_id: invoice_id,
                  _payment_id: invoice.payment_id,
                });
                return respond(200, { status: "paid", paid: true });
              }
            }
          } catch { /* generate new */ }
        }
      }

      // Get MP token
      const { data: tokenSetting } = await supabase
        .from("owner_settings").select("value").eq("key", "saas_mp_access_token").maybeSingle();
      const mpToken = tokenSetting?.value ? String(tokenSetting.value).replace(/"/g, "") : null;
      if (!mpToken || mpToken.length < 10) {
        return respond(503, { error: "Pagamento online não disponível. Contate o suporte." });
      }

      // Rate limit per barbershop
      const rlKey = `billing_pix:${bsId}`;
      const { data: rl } = await supabase.from("rate_limits").select("count, reset_at").eq("key", rlKey).maybeSingle();
      const now = new Date();
      if (rl && new Date(rl.reset_at) > now && rl.count >= 5) {
        return respond(429, { error: "Muitas tentativas. Aguarde alguns minutos." });
      }
      const resetAt = new Date(now.getTime() + 10 * 60 * 1000);
      await supabase.from("rate_limits").upsert(
        { key: rlKey, count: (rl && new Date(rl.reset_at) > now ? rl.count + 1 : 1), reset_at: resetAt.toISOString() },
        { onConflict: "key" }
      );

      const numAmount = Number(invoice.amount);
      const expirationDate = new Date();
      expirationDate.setMinutes(expirationDate.getMinutes() + 30);

      const { data: shop } = await supabase.from("barbershops").select("name").eq("id", bsId).maybeSingle();
      const shopName = shop?.name || "Tenant";

      const payerEmail = getValidPayerEmail(null, `billing_${bsId.substring(0, 8)}`);

      const mpResponse = await fetch("https://api.mercadopago.com/v1/payments", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${mpToken}`,
          "Content-Type": "application/json",
          "X-Idempotency-Key": `billing_${invoice_id}_${Date.now()}`,
        },
        body: JSON.stringify({
          transaction_amount: numAmount,
          description: `Fatura SaaS - ${shopName}`,
          payment_method_id: "pix",
          payer: { first_name: shopName.slice(0, 100), email: payerEmail },
          date_of_expiration: expirationDate.toISOString(),
          metadata: { invoice_id, barbershop_id: bsId, type: "billing_invoice" },
        }),
      });

      const mpData = await mpResponse.json();
      if (!mpResponse.ok) {
        const providerError = getMercadoPagoError(mpData, "Erro ao gerar PIX");
        console.error("MP Billing PIX Error:", JSON.stringify(mpData));
        return respond(502, { error: providerError });
      }

      const paymentId = String(mpData.id);
      const pixQrCode = mpData.point_of_interaction?.transaction_data?.qr_code_base64 || null;
      const pixQrCodeText = mpData.point_of_interaction?.transaction_data?.qr_code || null;

      // Update invoice with PIX data
      await supabase
        .from("billing_invoices")
        .update({
          payment_id: paymentId,
          pix_qr_code: pixQrCode,
          pix_qr_code_text: pixQrCodeText,
          payment_method: "pix",
          status: "awaiting_payment",
        })
        .eq("id", invoice_id);

      // Log attempt
      await supabase.from("billing_attempts").insert({
        invoice_id,
        barbershop_id: bsId,
        attempt_number: invoice.attempt_number,
        status: "pending",
        origin: "pix",
      });

      // Audit log
      await logBillingAudit(supabase, {
        event_type: "billing_pix_generated",
        description: `PIX gerado para fatura ${invoice_id}: R$ ${numAmount.toFixed(2)}`,
        actor_id: user.id,
        barbershop_id: bsId,
        metadata: { payment_id: paymentId, invoice_id, amount: numAmount },
      });

      return respond(200, {
        payment_id: paymentId,
        pix_qr_code: pixQrCode,
        pix_qr_code_text: pixQrCodeText,
        amount: numAmount,
        expiration: expirationDate.toISOString(),
        status: "pending",
      });
    }

    // ============================================================
    // ACTION: subscribe_plan - First subscription after trial (tenant admin)
    // ============================================================
    if (action === "subscribe_plan") {
      const { barbershop_id: bsId, plan_id } = body;
      if (!bsId || !plan_id) return respond(400, { error: "barbershop_id e plan_id obrigatórios" });

      const user = await authenticateUser(req, supabaseUrl);
      if (!user) return respond(401, { error: "Unauthorized" });

      const isAdmin = await checkBarbershopAdmin(supabase, user.id, bsId);
      const isOwner = await checkIsOwner(supabase, user.id);
      if (!isAdmin && !isOwner) return respond(403, { error: "Sem permissão" });

      // Get plan
      const { data: plan } = await supabase
        .from("plans")
        .select("*")
        .eq("id", plan_id)
        .eq("is_active", true)
        .maybeSingle();

      if (!plan) return respond(404, { error: "Plano não encontrado" });

      const numAmount = Number(plan.price);
      if (numAmount <= 0) return respond(400, { error: "Plano com preço inválido" });

      // Check if subscription already exists
      const { data: existingSub } = await supabase
        .from("billing_subscriptions")
        .select("barbershop_id, plan_id")
        .eq("barbershop_id", bsId)
        .maybeSingle();

      if (existingSub?.plan_id) {
        return respond(400, { error: "Já possui assinatura ativa. Use upgrade_plan." });
      }

      // Upsert subscription
      await supabase.from("billing_subscriptions").upsert({
        barbershop_id: bsId,
        plan_id: plan.id,
        plan_name: plan.name,
        amount: numAmount,
        status: "pending",
        billing_cycle: "monthly",
        updated_at: new Date().toISOString(),
      }, { onConflict: "barbershop_id" });

      // Update barbershop plan reference
      await supabase.from("barbershops").update({ plan_id: plan.id }).eq("id", bsId);

      // Create invoice
      const dueDate = new Date(Date.now() + 3 * 86400000).toISOString().split("T")[0];
      const { data: invoice } = await supabase
        .from("billing_invoices")
        .insert({
          barbershop_id: bsId,
          amount: numAmount,
          status: "pending",
          payment_method: "pix",
          due_date: dueDate,
          metadata: { type: "first_subscription", plan_name: plan.name },
        })
        .select("id")
        .single();

      if (!invoice) return respond(500, { error: "Erro ao criar fatura" });

      // Try to generate PIX via Mercado Pago
      const { data: tokenSetting } = await supabase
        .from("owner_settings").select("value").eq("key", "saas_mp_access_token").maybeSingle();
      const mpToken = tokenSetting?.value ? String(tokenSetting.value).replace(/"/g, "") : null;

      if (!mpToken || mpToken.length < 10) {
        // No MP configured - return invoice without PIX
        await logBillingAudit(supabase, {
          event_type: "subscription_created_no_mp",
          description: `Assinatura ${plan.name} criada sem MP configurado`,
          actor_id: user.id,
          barbershop_id: bsId,
          metadata: { plan_name: plan.name, amount: numAmount },
        });

        return respond(200, {
          success: true,
          invoice_id: invoice.id,
          amount: numAmount,
          plan_name: plan.name,
          payment_id: null,
          pix_qr_code: null,
          pix_qr_code_text: null,
          message: "Fatura criada. Contate o suporte para pagamento.",
        });
      }

      // Generate PIX
      const expirationDate = new Date();
      expirationDate.setMinutes(expirationDate.getMinutes() + 30);

      const { data: shop } = await supabase.from("barbershops").select("name").eq("id", bsId).maybeSingle();
      const shopName = shop?.name || "Tenant";

      const payerEmail = getValidPayerEmail(null, `billing_${bsId.substring(0, 8)}`);

      const mpResponse = await fetch("https://api.mercadopago.com/v1/payments", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${mpToken}`,
          "Content-Type": "application/json",
          "X-Idempotency-Key": `subscribe_${invoice.id}_${Date.now()}`,
        },
        body: JSON.stringify({
          transaction_amount: numAmount,
          description: `Assinatura ${plan.name} - ${shopName}`,
          payment_method_id: "pix",
          payer: { first_name: shopName.slice(0, 100), email: payerEmail },
          date_of_expiration: expirationDate.toISOString(),
          metadata: { invoice_id: invoice.id, barbershop_id: bsId, plan_name: plan.name, type: "first_subscription" },
        }),
      });

      const mpData = await mpResponse.json();
      if (!mpResponse.ok) {
        const providerError = getMercadoPagoError(mpData, "Erro ao gerar PIX da assinatura");
        console.error("MP Subscribe PIX Error:", JSON.stringify(mpData));
        // Invoice created but PIX failed - return partial
        return respond(502, { error: providerError, invoice_id: invoice.id });
      }

      const paymentId = String(mpData.id);
      const pixQrCode = mpData.point_of_interaction?.transaction_data?.qr_code_base64 || null;
      const pixQrCodeText = mpData.point_of_interaction?.transaction_data?.qr_code || null;

      // Update invoice with PIX data
      await supabase
        .from("billing_invoices")
        .update({
          payment_id: paymentId,
          pix_qr_code: pixQrCode,
          pix_qr_code_text: pixQrCodeText,
          status: "awaiting_payment",
        })
        .eq("id", invoice.id);

      await logBillingAudit(supabase, {
        event_type: "subscription_created",
        description: `Assinatura ${plan.name} criada: R$ ${numAmount.toFixed(2)}`,
        actor_id: user.id,
        barbershop_id: bsId,
        metadata: { plan_name: plan.name, amount: numAmount, payment_id: paymentId, invoice_id: invoice.id },
      });

      return respond(200, {
        success: true,
        invoice_id: invoice.id,
        amount: numAmount,
        plan_name: plan.name,
        payment_id: paymentId,
        pix_qr_code: pixQrCode,
        pix_qr_code_text: pixQrCodeText,
        expiration: expirationDate.toISOString(),
      });
    }

    // ============================================================
    // ACTION: upgrade_plan - Upgrade plan with proration (tenant admin)
    // ============================================================
    if (action === "upgrade_plan") {
      const { barbershop_id: bsId, new_plan_id } = body;
      if (!bsId || !new_plan_id) return respond(400, { error: "barbershop_id e new_plan_id obrigatórios" });

      const user = await authenticateUser(req, supabaseUrl);
      if (!user) return respond(401, { error: "Unauthorized" });

      const isAdmin = await checkBarbershopAdmin(supabase, user.id, bsId);
      const isOwner = await checkIsOwner(supabase, user.id);
      if (!isAdmin && !isOwner) return respond(403, { error: "Sem permissão" });

      // Get current subscription or trial barbershop
      let { data: sub } = await supabase
        .from("billing_subscriptions")
        .select("*")
        .eq("barbershop_id", bsId)
        .maybeSingle();

      // If no subscription record found, but barbershop is in trial, create a basic subscription structure
      if (!sub) {
        const { data: barbershop } = await supabase
          .from("barbershops")
          .select("plan, plan_id")
          .eq("id", bsId)
          .single();
        
        if (barbershop) {
          // Get basic plan info to simulate subscription record
          const { data: basicPlan } = await supabase
            .from("plans")
            .select("id, price, name")
            .eq("id", barbershop.plan_id)
            .maybeSingle();

          sub = {
            barbershop_id: bsId,
            plan_id: barbershop.plan_id,
            plan_name: barbershop.plan || basicPlan?.name || "Básico",
            amount: basicPlan?.price || 0,
            status: "trial",
            current_period_end: new Date(Date.now() + 30 * 86400000).toISOString()
          };
        }
      }

      if (!sub) return respond(404, { error: "Assinatura não encontrada" });

      // Check for pending invoices
      const { data: pendingInvs } = await supabase
        .from("billing_invoices")
        .select("id")
        .eq("barbershop_id", bsId)
        .in("status", ["pending", "overdue", "awaiting_payment"])
        .limit(1);
      
      if (pendingInvs && pendingInvs.length > 0) {
        return respond(400, { error: "Existem faturas pendentes. Regularize o pagamento antes de trocar de plano." });
      }

      // Get new plan
      const { data: newPlan } = await supabase
        .from("plans")
        .select("*")
        .eq("id", new_plan_id)
        .eq("is_active", true)
        .maybeSingle();

      if (!newPlan) return respond(404, { error: "Plano não encontrado" });

      const oldAmount = Math.max(0, Number(sub.amount));
      const newAmount = Math.max(0, Number(newPlan.price));

      // Se for trial, permitimos qualquer plano no upgrade (Pois o trial é "valor 0" para efeito de transição)
      const isTrial = sub.status === "trial";

      if (!isTrial && newAmount < oldAmount) {
        return respond(400, { error: "Para downgrade, use schedule_downgrade" });
      }

      if (newAmount === oldAmount && sub.plan_id === newPlan.id) {
        return respond(400, { error: "Você já possui este plano ativo" });
      }

      // Check for upgrade fee
      const { data: upgradeFeeSetting } = await supabase
        .from("owner_settings")
        .select("value")
        .eq("key", "saas_upgrade_fee")
        .maybeSingle();
      const upgradeFeeRaw = upgradeFeeSetting?.value ? String(upgradeFeeSetting.value).replace(/"/g, "") : "0";
      const upgradeFee = isNaN(Number(upgradeFeeRaw)) ? 0 : Number(upgradeFeeRaw);

      // Calculate proration
      const periodEnd = sub.current_period_end ? new Date(sub.current_period_end) : new Date(Date.now() + 30 * 86400000);
      const now = new Date();
      const remainingMs = Math.max(0, periodEnd.getTime() - now.getTime());
      const remainingDays = remainingMs / 86400000;
      const credit = remainingDays * (oldAmount / 30);
      const charge = remainingDays * (newAmount / 30);
      let prorationAmount = Math.round((charge - credit + upgradeFee) * 100) / 100;
      if (isNaN(prorationAmount) || prorationAmount < 0) prorationAmount = 0;

      // Update subscription immediately
      await supabase
        .from("billing_subscriptions")
        .upsert({
          barbershop_id: bsId,
          plan_id: newPlan.id,
          plan_name: newPlan.name,
          amount: newAmount,
          scheduled_plan_id: null,
          scheduled_plan_name: null,
          status: isTrial ? "active" : undefined, // Activate if coming from trial
          updated_at: new Date().toISOString(),
        }, { onConflict: "barbershop_id" });

      // Update barbershop plan reference
      await supabase.from("barbershops").update({ plan_id: newPlan.id }).eq("id", bsId);

      // Log billing event
      await supabase.from("billing_events").insert({
        barbershop_id: bsId,
        event_type: "upgrade",
        from_plan_id: sub.plan_id,
        to_plan_id: newPlan.id,
        from_amount: oldAmount,
        to_amount: newAmount,
        proration_credit: Math.round(credit * 100) / 100,
        proration_charge: Math.round(charge * 100) / 100,
        metadata: { remaining_days: Math.round(remainingDays * 10) / 10, proration_amount: prorationAmount },
      });

      // If there's a proration charge, create an invoice
      let pixResult = null;
      if (prorationAmount > 1) {
        try {
          const { data: invoice, error: invError } = await supabase
            .from("billing_invoices")
            .insert({
              barbershop_id: bsId,
              amount: prorationAmount,
              status: "pending",
              payment_method: "pix",
              due_date: new Date(Date.now() + 3 * 86400000).toISOString().split("T")[0],
              metadata: { type: "proration", from_plan: sub.plan_name, to_plan: newPlan.name },
            })
            .select("id")
            .maybeSingle();

          if (invError) {
            console.error("Invoice creation error:", invError);
          } else if (invoice) {
            pixResult = { invoice_id: invoice.id, amount: prorationAmount };
          }
        } catch (e) {
          console.error("Critical error creating invoice:", e);
        }
      }

      await logBillingAudit(supabase, {
        event_type: "plan_upgraded",
        description: `Upgrade: ${sub.plan_name} → ${newPlan.name} (R$ ${prorationAmount.toFixed(2)} proporcional)`,
        actor_id: user.id,
        barbershop_id: bsId,
        metadata: { from: sub.plan_name, to: newPlan.name, proration: prorationAmount },
      });

      return respond(200, {
        success: true,
        new_plan: newPlan.name,
        new_amount: newAmount,
        proration_amount: prorationAmount,
        proration_invoice: pixResult,
      });
    }

    // ============================================================
    // ACTION: schedule_downgrade - Schedule downgrade for next cycle
    // ============================================================
    if (action === "schedule_downgrade") {
      const { barbershop_id: bsId, new_plan_id } = body;
      if (!bsId || !new_plan_id) return respond(400, { error: "barbershop_id e new_plan_id obrigatórios" });

      const user = await authenticateUser(req, supabaseUrl);
      if (!user) return respond(401, { error: "Unauthorized" });

      const isAdmin = await checkBarbershopAdmin(supabase, user.id, bsId);
      const isOwner = await checkIsOwner(supabase, user.id);
      if (!isAdmin && !isOwner) return respond(403, { error: "Sem permissão" });

      const { data: sub } = await supabase
        .from("billing_subscriptions")
        .select("plan_id, plan_name, amount")
        .eq("barbershop_id", bsId)
        .maybeSingle();

      if (!sub) return respond(404, { error: "Assinatura não encontrada" });

      // Check for pending invoices
      const { data: pendingInvs } = await supabase
        .from("billing_invoices")
        .select("id")
        .eq("barbershop_id", bsId)
        .in("status", ["pending", "overdue", "awaiting_payment"])
        .limit(1);
      
      if (pendingInvs && pendingInvs.length > 0) {
        return respond(400, { error: "Existem faturas pendentes. Regularize o pagamento antes de agendar o downgrade." });
      }

      const { data: newPlan } = await supabase
        .from("plans")
        .select("id, name, price")
        .eq("id", new_plan_id)
        .eq("is_active", true)
        .maybeSingle();

      if (!newPlan) return respond(404, { error: "Plano não encontrado" });

      if (Number(newPlan.price) >= Number(sub.amount)) {
        return respond(400, { error: "Para upgrade, use upgrade_plan" });
      }

      // Check for downgrade fee
      const { data: downgradeFeeSetting } = await supabase
        .from("owner_settings")
        .select("value")
        .eq("key", "saas_downgrade_fee")
        .maybeSingle();
      const downgradeFee = downgradeFeeSetting?.value ? Number(String(downgradeFeeSetting.value).replace(/"/g, "")) : 0;

      // If there's a downgrade fee, create an invoice immediately
      if (downgradeFee > 0) {
        const { data: invoice } = await supabase
          .from("billing_invoices")
          .insert({
            barbershop_id: bsId,
            amount: downgradeFee,
            status: "pending",
            payment_method: "pix",
            due_date: new Date(Date.now() + 3 * 86400000).toISOString().split("T")[0],
            metadata: { type: "downgrade_fee", from_plan: sub.plan_name, to_plan: newPlan.name },
          })
          .select("id")
          .single();

        if (invoice) {
          // Return info that payment is needed before scheduling
          return respond(200, {
            success: false,
            needs_payment: true,
            amount: downgradeFee,
            invoice_id: invoice.id,
            error: `Taxa de alteração de R$ ${downgradeFee.toFixed(2)} necessária para downgrade.`
          });
        }
      }

      await supabase
        .from("billing_subscriptions")
        .update({
          scheduled_plan_id: newPlan.id,
          scheduled_plan_name: newPlan.name,
          updated_at: new Date().toISOString(),
        })
        .eq("barbershop_id", bsId);

      await supabase.from("billing_events").insert({
        barbershop_id: bsId,
        event_type: "downgrade_scheduled",
        from_plan_id: sub.plan_id,
        to_plan_id: newPlan.id,
        from_amount: Number(sub.amount),
        to_amount: Number(newPlan.price),
      });

      await logBillingAudit(supabase, {
        event_type: "plan_downgrade_scheduled",
        description: `Downgrade agendado: ${sub.plan_name} → ${newPlan.name}`,
        actor_id: user.id,
        barbershop_id: bsId,
        metadata: { from: sub.plan_name, to: newPlan.name },
      });

      return respond(200, {
        success: true,
        scheduled_plan: newPlan.name,
        effective_at: "next_billing_cycle",
      });
    }

    // ============================================================
    // ACTION: cancel_downgrade - Cancel scheduled downgrade
    // ============================================================
    if (action === "cancel_downgrade") {
      const { barbershop_id: bsId } = body;
      if (!bsId) return respond(400, { error: "barbershop_id obrigatório" });

      const user = await authenticateUser(req, supabaseUrl);
      if (!user) return respond(401, { error: "Unauthorized" });

      const isAdmin = await checkBarbershopAdmin(supabase, user.id, bsId);
      const isOwner = await checkIsOwner(supabase, user.id);
      if (!isAdmin && !isOwner) return respond(403, { error: "Sem permissão" });

      await supabase
        .from("billing_subscriptions")
        .update({ scheduled_plan_id: null, scheduled_plan_name: null, updated_at: new Date().toISOString() })
        .eq("barbershop_id", bsId);

      await logBillingAudit(supabase, {
        event_type: "downgrade_cancelled",
        description: "Downgrade agendado cancelado",
        actor_id: user.id,
        barbershop_id: bsId,
      });

      return respond(200, { success: true });
    }

    // ============================================================
    // ACTION: owner_approve_payment - Manual approval by owner
    // ============================================================
    if (action === "owner_approve_payment") {
      const { barbershop_id: bsId, invoice_id: invId, notes } = body;
      if (!bsId || !invId) return respond(400, { error: "barbershop_id e invoice_id obrigatórios" });

      const user = await authenticateUser(req, supabaseUrl);
      if (!user) return respond(401, { error: "Unauthorized" });

      const isOwner = await checkIsOwner(supabase, user.id);
      if (!isOwner) return respond(403, { error: "Apenas o owner pode aprovar manualmente" });

      // Get invoice
      const { data: invoice } = await supabase
        .from("billing_invoices")
        .select("*")
        .eq("id", invId)
        .eq("barbershop_id", bsId)
        .maybeSingle();
      
      if (!invoice) return respond(404, { error: "Fatura não encontrada" });
      if (invoice.status === "paid") return respond(400, { error: "Fatura já está paga" });

      // Mark as paid
      await supabase
        .from("billing_invoices")
        .update({
          status: "paid",
          paid_at: new Date().toISOString(),
          payment_method: "manual_approval",
          metadata: { ...invoice.metadata, approved_by: user.id, notes }
        })
        .eq("id", invId);

      // Reactivate barbershop and subscription
      await supabase
        .from("barbershops")
        .update({ status: "active", is_active: true })
        .eq("id", bsId);
      
      await supabase
        .from("billing_subscriptions")
        .update({ status: "active", retry_count: 0, updated_at: new Date().toISOString() })
        .eq("barbershop_id", bsId);

      await logBillingAudit(supabase, {
        event_type: "manual_payment_approval",
        description: `Pagamento de R$ ${Number(invoice.amount).toFixed(2)} aprovado manualmente por owner`,
        actor_id: user.id,
        barbershop_id: bsId,
        metadata: { invoice_id: invId, amount: invoice.amount, notes }
      });

      return respond(200, { success: true });
    }

    // ============================================================
    // ACTION: check_plan_limit - Server-side plan limit validation
    // ============================================================
    if (action === "check_plan_limit") {
      const { barbershop_id: bsId, resource } = body;
      if (!bsId || !resource) return respond(400, { error: "barbershop_id e resource obrigatórios" });

      const user = await authenticateUser(req, supabaseUrl);
      if (!user) return respond(401, { error: "Unauthorized" });

      const isAdmin = await checkBarbershopAdmin(supabase, user.id, bsId);
      const isOwner = await checkIsOwner(supabase, user.id);
      if (!isAdmin && !isOwner) return respond(403, { error: "Sem permissão" });

      const safeResource = String(resource).replace(/[^a-z_]/g, "").slice(0, 50);
      const { data, error } = await supabase.rpc("check_plan_limit", {
        _barbershop_id: bsId,
        _resource: safeResource,
      });

      if (error) {
        console.error("check_plan_limit error:", error);
        return respond(500, { error: "Erro ao verificar limite" });
      }

      return respond(200, data);
    }

    // ============================================================
    // ACTION: get_usage - Server-side tenant usage summary
    // ============================================================
    if (action === "get_usage") {
      const { barbershop_id: bsId } = body;
      if (!bsId) return respond(400, { error: "barbershop_id obrigatório" });

      const user = await authenticateUser(req, supabaseUrl);
      if (!user) return respond(401, { error: "Unauthorized" });

      const isAdmin = await checkBarbershopAdmin(supabase, user.id, bsId);
      const isOwner = await checkIsOwner(supabase, user.id);
      if (!isAdmin && !isOwner) return respond(403, { error: "Sem permissão" });

      const { data, error } = await supabase.rpc("get_tenant_usage", {
        _barbershop_id: bsId,
      });

      if (error) {
        console.error("get_tenant_usage error:", error);
        return respond(500, { error: "Erro ao obter uso" });
      }

      return respond(200, data);
    }

    return respond(400, { error: "Ação inválida" });
  } catch (err) {
    console.error("Error:", err);
    return respond(500, { error: "Erro interno" });
  }
});
