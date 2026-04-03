import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
  const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

  // --- AUTH CHECK: require valid JWT with owner role, OR a valid cron secret ---
  const authHeader = req.headers.get("authorization") || "";
  const cronSecret = Deno.env.get("CRON_SECRET");

  let authorized = false;

  // Check cron secret first (for automated calls)
  if (cronSecret && authHeader === `Bearer ${cronSecret}`) {
    authorized = true;
  }

  // Otherwise validate JWT and check for owner role
  if (!authorized) {
    const supabaseAuth = createClient(SUPABASE_URL, Deno.env.get("SUPABASE_ANON_KEY") || SUPABASE_SERVICE_ROLE_KEY);
    const token = authHeader.replace("Bearer ", "");
    if (!token) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    const { data: { user }, error } = await supabaseAuth.auth.getUser(token);
    if (error || !user) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Verify owner role using service role client
    const adminClient = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);
    const { data: hasOwnerRole } = await adminClient.rpc("has_role", {
      _user_id: user.id,
      _role: "owner",
    });
    if (!hasOwnerRole) {
      return new Response(JSON.stringify({ error: "Forbidden: owner role required" }), {
        status: 403,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
  }

  const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

  try {
    const { event_type, metadata } = await req.json();
    if (!event_type) {
      return new Response(JSON.stringify({ error: "event_type required" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Get owner's WhatsApp number from owner_settings
    const { data: ownerSetting } = await supabase
      .from("owner_settings")
      .select("value")
      .eq("key", "owner_whatsapp")
      .maybeSingle();

    const ownerPhone = ownerSetting?.value
      ? String(typeof ownerSetting.value === "string" ? ownerSetting.value : (ownerSetting.value as any)?.phone || "")
      : "";

    if (!ownerPhone) {
      await supabase.from("security_logs").insert({
        action: "whatsapp_alert_failed",
        resource: "security-whatsapp-alert",
        status: "failed",
        metadata: { event_type, reason: "owner_whatsapp_not_configured", ...metadata },
      });
      return new Response(JSON.stringify({ sent: false, reason: "no_owner_phone" }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const now = new Date().toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo" });
    const meta = metadata || {};
    const eventLabels: Record<string, string> = {
      account_locked: "Conta bloqueada por força bruta",
      new_ip_login: "Login de IP novo detectado",
      new_device_login: "Login de dispositivo novo",
      fraud_event: "Evento de fraude registrado",
      high_risk_user: "Usuário com risco elevado",
    };

    const message = `🔐 *Alerta de Segurança — OppsEvo*\n\nTipo: ${eventLabels[event_type] || event_type}\nUsuário: ${meta.email || meta.user_id || "N/A"}\nIP: ${meta.ip || "N/A"}\nData: ${now}\n\nAcesse o painel para mais detalhes.`;

    const { data: integrations } = await supabase
      .from("integrations")
      .select("config, barbershop_id")
      .eq("type", "evolution_api")
      .eq("status", "active")
      .limit(1);

    const integration = integrations?.[0];
    if (!integration?.config) {
      await supabase.from("security_logs").insert({
        action: "whatsapp_alert_failed",
        resource: "security-whatsapp-alert",
        status: "failed",
        metadata: { event_type, reason: "no_evolution_integration", ...metadata },
      });
      return new Response(JSON.stringify({ sent: false, reason: "no_evolution_integration" }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const config = integration.config as any;
    const phone = ownerPhone.replace(/\D/g, "").slice(0, 15);

    try {
      const res = await fetch(`${config.server_url}/message/sendText/${config.instance_name}`, {
        method: "POST",
        headers: { "Content-Type": "application/json", apikey: config.api_key },
        body: JSON.stringify({ number: phone, text: message }),
      });

      const success = res.ok;

      await supabase.from("security_logs").insert({
        action: success ? "whatsapp_alert_sent" : "whatsapp_alert_failed",
        resource: "security-whatsapp-alert",
        status: success ? "allowed" : "failed",
        metadata: { event_type, phone: `***${phone.slice(-4)}`, ...metadata },
      });

      return new Response(JSON.stringify({ sent: success }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    } catch (err) {
      await supabase.from("security_logs").insert({
        action: "whatsapp_alert_failed",
        resource: "security-whatsapp-alert",
        status: "failed",
        metadata: { event_type, error: String(err).slice(0, 200), ...metadata },
      });
      return new Response(JSON.stringify({ sent: false, error: "send_failed" }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
  } catch (err) {
    return new Response(JSON.stringify({ error: "invalid_request" }), {
      status: 400,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
