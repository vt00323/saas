import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

function respond(status: number, body: Record<string, unknown>) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");

    if (!supabaseUrl || !serviceRoleKey) {
      console.error("Missing environment variables:", {
        hasUrl: !!supabaseUrl,
        hasKey: !!serviceRoleKey,
      });
      return respond(500, { error: "Server configuration error" });
    }

    const body = await req.json();
    const { action } = body;

    const supabase = createClient(supabaseUrl, serviceRoleKey);

    // ACTION: configure - Owner saves their MP Access Token for SaaS payments
    if (action === "configure") {
      const authHeader = req.headers.get("Authorization");
      if (!authHeader?.startsWith("Bearer ")) {
        return respond(401, { error: "Unauthorized" });
      }

      const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
      if (!anonKey) return respond(500, { error: "Server configuration error" });

      const supabaseAuth = createClient(supabaseUrl, anonKey, {
        global: { headers: { Authorization: authHeader } },
      });

      const { data: { user }, error: authErr } = await supabaseAuth.auth.getUser();
      if (authErr || !user) return respond(401, { error: "Unauthorized" });

      const { data: isOwner } = await supabase.rpc("is_owner", { _user_id: user.id });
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

      // Store securely in owner_settings
      await supabase.from("owner_settings").upsert(
        { key: "saas_mp_access_token", value: JSON.stringify(access_token.trim()), updated_at: new Date().toISOString() },
        { onConflict: "key" }
      );
      await supabase.from("owner_settings").upsert(
        { key: "saas_mp_nickname", value: JSON.stringify(mpUser.nickname || mpUser.email || ""), updated_at: new Date().toISOString() },
        { onConflict: "key" }
      );

      // Save public key if provided
      if (public_key && typeof public_key === "string" && public_key.trim().length > 5) {
        await supabase.from("owner_settings").upsert(
          { key: "saas_mp_public_key", value: JSON.stringify(public_key.trim()), updated_at: new Date().toISOString() },
          { onConflict: "key" }
        );
      }

      await supabase.from("owner_logs").insert({
        event_type: "saas_mp_configured",
        description: `Mercado Pago SaaS configurado: ${mpUser.nickname || mpUser.email}`,
        severity: "info",
        actor: "owner",
        actor_id: user.id,
        metadata: { nickname: mpUser.nickname, email: mpUser.email, has_public_key: !!(public_key && public_key.trim().length > 5) },
      });

      return respond(200, {
        success: true,
        mp_user: { nickname: mpUser.nickname, email: mpUser.email },
      });
    }

    // ACTION: status - Check if SaaS MP is configured
    if (action === "status") {
      const { data: tokenSetting } = await supabase
        .from("owner_settings")
        .select("value")
        .eq("key", "saas_mp_access_token")
        .maybeSingle();

      const { data: nicknameSetting } = await supabase
        .from("owner_settings")
        .select("value")
        .eq("key", "saas_mp_nickname")
        .maybeSingle();

      const { data: publicKeySetting } = await supabase
        .from("owner_settings")
        .select("value")
        .eq("key", "saas_mp_public_key")
        .maybeSingle();

      const configured = !!tokenSetting?.value && String(tokenSetting.value).replace(/"/g, "").length > 10;
      const nickname = nicknameSetting?.value ? String(nicknameSetting.value).replace(/"/g, "") : null;
      const publicKey = publicKeySetting?.value ? String(publicKeySetting.value).replace(/"/g, "") : null;
      const hasPublicKey = !!publicKey && publicKey.length > 5;

      return respond(200, { configured, nickname, has_public_key: hasPublicKey, public_key: hasPublicKey ? publicKey : null });
    }

    // ACTION: disconnect - Remove SaaS MP token
    if (action === "disconnect") {
      const authHeader = req.headers.get("Authorization");
      if (!authHeader?.startsWith("Bearer ")) return respond(401, { error: "Unauthorized" });

      const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
      if (!anonKey) return respond(500, { error: "Server configuration error" });

      const supabaseAuth = createClient(supabaseUrl, anonKey, {
        global: { headers: { Authorization: authHeader } },
      });
      const { data: { user } } = await supabaseAuth.auth.getUser();
      if (!user) return respond(401, { error: "Unauthorized" });

      const { data: isOwner } = await supabase.rpc("is_owner", { _user_id: user.id });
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

      return respond(200, { success: true });
    }

    // ACTION: create_payment - Create PIX payment for SaaS plan
    if (action === "create_payment") {
      const { plan_name, amount, payer_name, payer_email } = body;

      if (!plan_name || !amount || !payer_name) {
        return respond(400, { error: "Campos obrigatórios: plan_name, amount, payer_name" });
      }

      const numAmount = Number(amount);
      if (isNaN(numAmount) || numAmount <= 0 || numAmount > 999999) {
        return respond(400, { error: "Valor inválido" });
      }

      // Get owner's MP access token
      const { data: tokenSetting } = await supabase
        .from("owner_settings")
        .select("value")
        .eq("key", "saas_mp_access_token")
        .maybeSingle();

      const mpToken = tokenSetting?.value ? String(tokenSetting.value).replace(/"/g, "") : null;
      if (!mpToken || mpToken.length < 10) {
        return respond(503, { error: "Pagamento online não disponível no momento. Entre em contato com o suporte." });
      }

      // Rate limit by payer email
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

      // Create PIX payment via MP
      const expirationDate = new Date();
      expirationDate.setMinutes(expirationDate.getMinutes() + 30);

      const safeName = String(payer_name).replace(/[<>&"'`\\\/\x00-\x1f]/g, "").trim().slice(0, 100);
      const safeEmail = payer_email || `saas_${Date.now()}@pagamento.local`;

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
        console.error("MP Error:", JSON.stringify(mpData));
        return respond(500, { error: "Erro ao gerar pagamento PIX" });
      }

      const paymentId = String(mpData.id);
      const pixQrCode = mpData.point_of_interaction?.transaction_data?.qr_code_base64 || null;
      const pixQrCodeText = mpData.point_of_interaction?.transaction_data?.qr_code || null;

      // Log the payment
      await supabase.from("owner_logs").insert({
        event_type: "saas_payment_created",
        description: `Pagamento PIX criado para plano ${plan_name}: R$ ${numAmount.toFixed(2)}`,
        severity: "info",
        actor: "system",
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

    // ACTION: create_card_payment - Create card payment for SaaS plan
    if (action === "create_card_payment") {
      const { plan_name, amount, payer_name, payer_email, card_token, installments, doc_type, doc_number } = body;

      if (!plan_name || !amount || !payer_name || !card_token) {
        return respond(400, { error: "Campos obrigatórios: plan_name, amount, payer_name, card_token" });
      }

      const numAmount = Number(amount);
      if (isNaN(numAmount) || numAmount <= 0 || numAmount > 999999) {
        return respond(400, { error: "Valor inválido" });
      }

      // Validate card_token format
      const safeCardToken = String(card_token).replace(/[^a-zA-Z0-9_-]/g, "");
      if (!safeCardToken || safeCardToken.length < 10) {
        return respond(400, { error: "Token de cartão inválido" });
      }

      // Get owner's MP access token
      const { data: tokenSetting } = await supabase
        .from("owner_settings")
        .select("value")
        .eq("key", "saas_mp_access_token")
        .maybeSingle();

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
      const safeEmail = payer_email || `saas_${Date.now()}@pagamento.local`;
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
        const cause = mpData?.cause?.[0]?.description || mpData?.message || "Erro ao processar cartão";
        return respond(400, { error: cause, status: "rejected" });
      }

      const paymentId = String(mpData.id);
      const status = mpData.status === "approved" ? "paid" : mpData.status === "rejected" ? "rejected" : "pending";

      await supabase.from("owner_logs").insert({
        event_type: "saas_card_payment",
        description: `Pagamento cartão ${status} para plano ${plan_name}: R$ ${numAmount.toFixed(2)}`,
        severity: status === "paid" ? "info" : "warning",
        actor: "system",
        metadata: { payment_id: paymentId, plan_name, amount: numAmount, status, status_detail: mpData.status_detail },
      });

      return respond(200, {
        payment_id: paymentId,
        status,
        paid: status === "paid",
        status_detail: mpData.status_detail,
      });
    }

    // ACTION: check_payment - Check payment status
    if (action === "check_payment") {
      const { payment_id } = body;
      if (!payment_id) return respond(400, { error: "payment_id obrigatório" });

      const safePaymentId = String(payment_id).replace(/[^a-zA-Z0-9_-]/g, "");
      if (!safePaymentId) return respond(400, { error: "payment_id inválido" });

      const { data: tokenSetting } = await supabase
        .from("owner_settings")
        .select("value")
        .eq("key", "saas_mp_access_token")
        .maybeSingle();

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
      return respond(200, {
        status: mpData.status,
        status_detail: mpData.status_detail,
        paid: mpData.status === "approved",
      });
    }

    return respond(400, { error: "Ação inválida" });
  } catch (err) {
    console.error("Error:", err);
    return respond(500, { error: "Erro interno" });
  }
});
