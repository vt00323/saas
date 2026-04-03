import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const applyTemplate = (template: string, vars: Record<string, string>): string => {
  let result = template;
  for (const [key, value] of Object.entries(vars)) {
    result = result.replaceAll(`{${key}}`, value);
  }
  return result;
};

const SEND_RATE_LIMIT = 30;
const SEND_RATE_WINDOW_MS = 60_000;

async function checkSendRateLimit(supabase: any, key: string): Promise<boolean> {
  const now = new Date();
  const resetAt = new Date(now.getTime() + SEND_RATE_WINDOW_MS);
  const { data } = await supabase.from("rate_limits").select("count, reset_at").eq("key", key).maybeSingle();
  if (!data || new Date(data.reset_at) < now) {
    await supabase.from("rate_limits").upsert({ key, count: 1, reset_at: resetAt.toISOString() }, { onConflict: "key" });
    return true;
  }
  const newCount = data.count + 1;
  await supabase.from("rate_limits").update({ count: newCount }).eq("key", key);
  return newCount <= SEND_RATE_LIMIT;
}

function sanitizePhone(phone: string): string {
  return phone.replace(/\D/g, "").slice(0, 15);
}

interface EvolutionConfig {
  server_url: string;
  instance_name: string;
  api_key: string;
}

async function getEvolutionConfig(supabase: any, barbershopId: string): Promise<EvolutionConfig | null> {
  const { data } = await supabase
    .from("integrations")
    .select("config")
    .eq("barbershop_id", barbershopId)
    .eq("type", "evolution_api")
    .eq("status", "active")
    .maybeSingle();
  if (!data?.config) return null;
  const c = data.config as any;
  if (!c.server_url || !c.instance_name || !c.api_key) return null;
  return { server_url: c.server_url, instance_name: c.instance_name, api_key: c.api_key };
}

async function authenticateCaller(req: Request): Promise<{ userId: string | null; error?: Response }> {
  const authHeader = req.headers.get("Authorization");
  if (!authHeader?.startsWith("Bearer ")) {
    return { userId: null, error: new Response(JSON.stringify({ error: "Unauthorized" }), { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } }) };
  }
  const supabaseAuth = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, { global: { headers: { Authorization: authHeader } } });
  const { data: { user: authUser }, error: authErr } = await supabaseAuth.auth.getUser();
  if (authErr || !authUser) {
    return { userId: null, error: new Response(JSON.stringify({ error: "Unauthorized" }), { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } }) };
  }
  return { userId: authUser.id };
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
  const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

  // Load notification settings
  const { data: allSettings } = await supabase.from("notification_settings").select("barbershop_id, notification_type, enabled, template");
  const settingsByShop: Record<string, Record<string, { enabled: boolean; template: string }>> = {};
  for (const s of allSettings || []) {
    if (!settingsByShop[s.barbershop_id]) settingsByShop[s.barbershop_id] = {};
    settingsByShop[s.barbershop_id][s.notification_type] = { enabled: s.enabled, template: s.template || "" };
  }
  const getTemplate = (shopId: string, type: string, fallback: string) => settingsByShop[shopId]?.[type]?.template || fallback;
  const isEnabled = (shopId: string, type: string) => settingsByShop[shopId]?.[type]?.enabled !== false;

  const { data: shopSettingsData } = await supabase.from("barbershop_settings").select("barbershop_id, name");
  const shopNames: Record<string, string> = {};
  for (const s of shopSettingsData || []) shopNames[s.barbershop_id] = s.name;

  const sendViaEvolution = async (
    evoConfig: EvolutionConfig,
    phone: string,
    message: string,
    recipientName: string,
    notificationType: string,
    appointmentId?: string,
    barbershopId?: string
  ) => {
    const formattedPhone = sanitizePhone(phone);
    if (formattedPhone.length < 10) return { success: false, error: "Phone number too short" };

    try {
      const res = await fetch(`${evoConfig.server_url}/message/sendText/${evoConfig.instance_name}`, {
        method: "POST",
        headers: { "Content-Type": "application/json", apikey: evoConfig.api_key },
        body: JSON.stringify({ number: formattedPhone, text: message.slice(0, 4096) }),
      });
      const data = await res.json();
      const logEntry: Record<string, unknown> = {
        notification_type: notificationType,
        recipient_phone: formattedPhone,
        recipient_name: recipientName,
        message: message.slice(0, 4096),
        status: res.ok ? "sent" : "failed",
        error_message: res.ok ? null : JSON.stringify(data),
        appointment_id: appointmentId || null,
        provider: "evolution",
      };
      if (barbershopId) logEntry.barbershop_id = barbershopId;
      await supabase.from("notification_logs").insert(logEntry);
      if (!res.ok) throw new Error(`Evolution API error [${res.status}]`);
      return { success: true, data };
    } catch (err) {
      console.error("Send error:", err);
      return { success: false, error: String(err) };
    }
  };

  try {
    const { action, ...params } = await req.json();

    const protectedActions = ["send-text", "update-settings", "get-settings", "get-logs"];
    if (protectedActions.includes(action)) {
      const { userId, error: authError } = await authenticateCaller(req);
      if (authError) return authError;

      if (action === "send-text" || action === "update-settings") {
        const barbershopId = params.barbershop_id || params.barbershopId;
        if (barbershopId) {
          const { data: userShops } = await supabase.rpc("get_user_barbershop_ids", { _user_id: userId });
          const { data: isOwner } = await supabase.rpc("is_owner", { _user_id: userId });
          const belongs = isOwner || (Array.isArray(userShops) && userShops.includes(barbershopId));
          if (!belongs) {
            await supabase.from("security_logs").insert({
              user_id: userId, barbershop_id: barbershopId,
              action: `whatsapp_${action}`, resource: "whatsapp-evolution",
              status: "denied", metadata: { reason: "cross_tenant_access" },
            });
            return new Response(JSON.stringify({ error: "Sem permissão para esta barbearia" }), { status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" } });
          }
        }
      }
    }

    switch (action) {
      case "send-text": {
        const { phone, message, recipientName, notificationType, appointmentId, barbershop_id } = params;
        if (!phone || !message) {
          return new Response(JSON.stringify({ error: "phone e message são obrigatórios" }), { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } });
        }
        if (!barbershop_id) {
          return new Response(JSON.stringify({ error: "barbershop_id é obrigatório" }), { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } });
        }

        const evoConfig = await getEvolutionConfig(supabase, barbershop_id);
        if (!evoConfig) {
          return new Response(JSON.stringify({ error: "Evolution API não configurada para esta barbearia" }), { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } });
        }

        const rlKey = `whatsapp:${barbershop_id}`;
        const allowed = await checkSendRateLimit(supabase, rlKey);
        if (!allowed) {
          return new Response(JSON.stringify({ error: "Limite de envio atingido. Aguarde." }), { status: 429, headers: { ...corsHeaders, "Content-Type": "application/json" } });
        }

        const result = await sendViaEvolution(evoConfig, phone, message, recipientName || "", notificationType || "custom_message", appointmentId, barbershop_id);
        if (!result.success) throw new Error(result.error);
        return new Response(JSON.stringify({ success: true, data: result.data }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
      }

      case "get-status": {
        const { barbershop_id } = params;
        if (!barbershop_id) return new Response(JSON.stringify({ connected: false, state: "no_tenant" }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
        
        const evoConfig = await getEvolutionConfig(supabase, barbershop_id);
        if (!evoConfig) return new Response(JSON.stringify({ connected: false, state: "not_configured" }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });

        try {
          const res = await fetch(`${evoConfig.server_url}/instance/connectionState/${evoConfig.instance_name}`, {
            headers: { apikey: evoConfig.api_key },
          });
          const data = await res.json();
          const state = data?.instance?.state || data?.state || "unknown";
          return new Response(JSON.stringify({ connected: state === "open", state }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
        } catch {
          return new Response(JSON.stringify({ connected: false, state: "error" }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
        }
      }

      case "get-qrcode": {
        const { barbershop_id } = params;
        if (!barbershop_id) return new Response(JSON.stringify({ connected: false, image: null }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });

        const evoConfig = await getEvolutionConfig(supabase, barbershop_id);
        if (!evoConfig) return new Response(JSON.stringify({ connected: false, image: null }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });

        try {
          const res = await fetch(`${evoConfig.server_url}/instance/connect/${evoConfig.instance_name}`, {
            headers: { apikey: evoConfig.api_key },
          });
          const data = await res.json();
          const qr = data?.base64 || data?.qrcode?.base64 || null;
          const image = qr ? (qr.startsWith("data:") ? qr : `data:image/png;base64,${qr}`) : null;
          return new Response(JSON.stringify({ connected: false, image }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
        } catch {
          return new Response(JSON.stringify({ connected: false, image: null }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
        }
      }

      case "send-confirmation": {
        const { appointmentId } = params;
        if (!appointmentId || !UUID_REGEX.test(appointmentId)) {
          return new Response(JSON.stringify({ error: "appointmentId inválido" }), { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } });
        }

        const { data: appt } = await supabase
          .from("appointments")
          .select("id, appointment_date, appointment_time, barber_id, service_id, user_id, guest_name, guest_phone, barbershop_id")
          .eq("id", appointmentId).single();
        if (!appt) return new Response(JSON.stringify({ error: "Appointment not found" }), { status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" } });

        const bsId = appt.barbershop_id;
        const evoConfig = await getEvolutionConfig(supabase, bsId);
        if (!evoConfig) {
          return new Response(JSON.stringify({ success: true, results: { confirmation: { sent: false, reason: "evolution_not_configured" } } }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
        }

        const [serviceRes, barberRes] = await Promise.all([
          supabase.from("services").select("name").eq("id", appt.service_id).single(),
          supabase.from("barbers").select("name").eq("id", appt.barber_id).single(),
        ]);
        const serviceName = serviceRes.data?.name || "serviço";
        const barberName = barberRes.data?.name || "profissional";
        const shopName = shopNames[bsId] || "Barbearia";

        let clientName = appt.guest_name || "Cliente";
        let clientPhone = appt.guest_phone;
        if (appt.user_id && !clientPhone) {
          const { data: profile } = await supabase.from("profiles").select("full_name, phone").eq("user_id", appt.user_id).single();
          if (profile) { clientName = appt.guest_name || profile.full_name || "Cliente"; clientPhone = clientPhone || profile.phone; }
        }
        if (!clientPhone) {
          return new Response(JSON.stringify({ success: true, results: { confirmation: { sent: false, reason: "no_phone" } } }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
        }

        const now = new Date(new Date().toLocaleString("en-US", { timeZone: "America/Sao_Paulo" }));
        const todayStr = now.toISOString().split("T")[0];
        const formattedTime = appt.appointment_time.slice(0, 5);
        const formattedDate = new Date(appt.appointment_date + "T00:00:00").toLocaleDateString("pt-BR");
        const templateVars = { nome: clientName, hora: formattedTime, data: formattedDate, servico: serviceName, barbeiro: barberName, barbearia: shopName };

        const isToday = appt.appointment_date === todayStr;
        const notifType = isToday ? "confirmation_today" : "confirmation_future";
        if (!isEnabled(bsId, notifType)) {
          return new Response(JSON.stringify({ success: true, results: { confirmation: { sent: false, reason: "disabled" } } }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
        }

        const tpl = isToday
          ? getTemplate(bsId, "confirmation_today", "Olá {nome}, seu agendamento foi confirmado para hoje às {hora}, serviço: {servico}.")
          : getTemplate(bsId, "confirmation_future", "Olá {nome}, seu agendamento foi confirmado para {data} às {hora}.\nVocê receberá um lembrete automático antes do atendimento.");
        const message = applyTemplate(tpl, templateVars);
        const result = await sendViaEvolution(evoConfig, clientPhone, message, clientName, notifType, appt.id, bsId);

        return new Response(JSON.stringify({ success: true, results: { confirmation: { sent: result.success, clientName, message } } }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
      }

      case "notify-barber": {
        const { appointmentId, barberId, clientName, serviceName, appointmentDate, appointmentTime, barbershop_id: notifyBsId } = params;
        if (barberId && !UUID_REGEX.test(barberId as string)) {
          return new Response(JSON.stringify({ error: "barberId inválido" }), { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } });
        }

        const { data: barber } = await supabase.from("barbers").select("name, phone, receive_whatsapp_notification, barbershop_id").eq("id", barberId).single();
        if (!barber) throw new Error("Profissional não encontrado");
        if (!barber.phone) return new Response(JSON.stringify({ success: false, reason: "no_phone" }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
        if (!barber.receive_whatsapp_notification) return new Response(JSON.stringify({ success: false, reason: "notifications_disabled" }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });

        const bsId = (notifyBsId as string) || barber.barbershop_id;
        const evoConfig = await getEvolutionConfig(supabase, bsId);
        if (!evoConfig) return new Response(JSON.stringify({ success: false, reason: "evolution_not_configured" }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });

        const formattedDate = new Date((appointmentDate as string) + "T00:00:00").toLocaleDateString("pt-BR");
        const formattedTime = (appointmentTime as string).slice(0, 5);
        const shopName = shopNames[bsId] || "Barbearia";

        const tpl = getTemplate(bsId, "barber_new_appointment", "📅 Novo agendamento!\nCliente: {nome}\nServiço: {servico}\nData: {data} às {hora}");
        const message = applyTemplate(tpl, { nome: clientName as string, servico: serviceName as string, data: formattedDate, hora: formattedTime, barbeiro: barber.name, barbearia: shopName });
        const result = await sendViaEvolution(evoConfig, barber.phone, message, barber.name, "barber_new_appointment", appointmentId as string, bsId);
        if (!result.success) throw new Error(result.error);
        return new Response(JSON.stringify({ success: true, data: result.data }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
      }

      case "get-settings": {
        const { barbershop_id: settingsBsId } = params;
        let settingsQuery = supabase.from("notification_settings").select("*").order("notification_type");
        if (settingsBsId) settingsQuery = settingsQuery.eq("barbershop_id", settingsBsId);
        const { data, error } = await settingsQuery;
        if (error) throw error;
        return new Response(JSON.stringify(data), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
      }

      case "update-settings": {
        const { id, ...updates } = params;
        if (!id || !UUID_REGEX.test(id as string)) {
          return new Response(JSON.stringify({ error: "id inválido" }), { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } });
        }
        const { data, error } = await supabase.from("notification_settings").update(updates).eq("id", id).select().single();
        if (error) throw error;
        return new Response(JSON.stringify(data), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
      }

      case "get-logs": {
        const { limit = 50, offset = 0, barbershop_id: logsBsId } = params;
        const safeLimit = Math.min(Math.max(1, Number(limit) || 50), 200);
        const safeOffset = Math.max(0, Number(offset) || 0);
        let logsQuery = supabase.from("notification_logs").select("*", { count: "exact" }).order("created_at", { ascending: false });
        if (logsBsId) logsQuery = logsQuery.eq("barbershop_id", logsBsId);
        const { data, error, count } = await logsQuery.range(safeOffset, safeOffset + safeLimit - 1);
        if (error) throw error;
        return new Response(JSON.stringify({ data, count }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
      }

      default:
        return new Response(JSON.stringify({ error: "Invalid action" }), { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }
  } catch (error: unknown) {
    console.error("WhatsApp Evolution error:", error);
    const errorMessage = error instanceof Error ? error.message : "Unknown error";
    return new Response(JSON.stringify({ error: errorMessage }), { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } });
  }
});
