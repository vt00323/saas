import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-cron-secret, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

const applyTemplate = (template: string, vars: Record<string, string>): string => {
  let result = template;
  for (const [key, value] of Object.entries(vars)) {
    result = result.replaceAll(`{${key}}`, value);
  }
  return result;
};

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

async function validateCaller(req: Request): Promise<{ ok: boolean; error?: string; status?: number }> {
  const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
  const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  const cronSecret = req.headers.get("x-cron-secret");

  if (cronSecret) {
    const svc = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);
    const { data: dbSecret } = await svc.from("owner_settings").select("value").eq("key", "cron_secret").single();
    const effectiveSecret = (dbSecret?.value as string) || Deno.env.get("CRON_SECRET");
    if (effectiveSecret && cronSecret === effectiveSecret) return { ok: true };
    return { ok: false, error: "Unauthorized: invalid cron secret", status: 401 };
  }

  const authHeader = req.headers.get("Authorization");
  if (!authHeader?.startsWith("Bearer ")) return { ok: false, error: "Unauthorized", status: 401 };

  try {
    const supabaseAuth = createClient(SUPABASE_URL, Deno.env.get("SUPABASE_ANON_KEY")!, { global: { headers: { Authorization: authHeader } } });
    const { data: { user }, error } = await supabaseAuth.auth.getUser();
    if (error || !user) return { ok: false, error: "Unauthorized", status: 401 };

    const svc = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);
    const { data: ownerCheck } = await svc.rpc("is_owner", { _user_id: user.id });
    if (!ownerCheck) return { ok: false, error: "Forbidden: owner role required", status: 403 };
    return { ok: true };
  } catch {
    return { ok: false, error: "Unauthorized", status: 401 };
  }
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  const auth = await validateCaller(req);
  if (!auth.ok) {
    return new Response(JSON.stringify({ error: auth.error }), { status: auth.status || 401, headers: { ...corsHeaders, "Content-Type": "application/json" } });
  }

  const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
  const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

  const sendWhatsApp = async (evoConfig: EvolutionConfig, phone: string, message: string, recipientName: string, notificationType: string, appointmentId: string, barbershopId: string) => {
    const formattedPhone = phone.replace(/\D/g, "");
    if (!/^\d{10,15}$/.test(formattedPhone)) return false;

    try {
      const res = await fetch(`${evoConfig.server_url}/message/sendText/${evoConfig.instance_name}`, {
        method: "POST",
        headers: { "Content-Type": "application/json", apikey: evoConfig.api_key },
        body: JSON.stringify({ number: formattedPhone, text: message }),
      });
      const data = await res.json();
      await supabase.from("notification_logs").insert({
        notification_type: notificationType, recipient_phone: formattedPhone,
        recipient_name: recipientName, message, status: res.ok ? "sent" : "failed",
        error_message: res.ok ? null : JSON.stringify(data),
        appointment_id: appointmentId, barbershop_id: barbershopId, provider: "evolution",
      });
      return res.ok;
    } catch (err) {
      await supabase.from("notification_logs").insert({
        notification_type: notificationType, recipient_phone: formattedPhone,
        recipient_name: recipientName, message, status: "failed",
        error_message: String(err), appointment_id: appointmentId,
        barbershop_id: barbershopId, provider: "evolution",
      });
      return false;
    }
  };

  try {
    const body = await req.json().catch(() => ({}));
    const action = body.action || "run-reminders";

    const now = new Date();
    const brNow = new Date(now.toLocaleString("en-US", { timeZone: "America/Sao_Paulo" }));
    const todayStr = brNow.toISOString().split("T")[0];
    const currentHour = brNow.getHours();
    const currentMinute = brNow.getMinutes();
    const currentTimeMinutes = currentHour * 60 + currentMinute;

    const tomorrow = new Date(brNow);
    tomorrow.setDate(tomorrow.getDate() + 1);
    const tomorrowStr = tomorrow.toISOString().split("T")[0];

    const results: Record<string, unknown> = {};

    const { data: allSettings } = await supabase.from("notification_settings").select("barbershop_id, notification_type, enabled, template");
    const settingsByShop: Record<string, Record<string, { enabled: boolean; template: string }>> = {};
    for (const s of allSettings || []) {
      if (!settingsByShop[s.barbershop_id]) settingsByShop[s.barbershop_id] = {};
      settingsByShop[s.barbershop_id][s.notification_type] = { enabled: s.enabled, template: s.template || "" };
    }
    const getTemplate = (shopId: string, type: string, fallback: string) => settingsByShop[shopId]?.[type]?.template || fallback;
    const isEnabled = (shopId: string, type: string) => settingsByShop[shopId]?.[type]?.enabled !== false;

    const { data: shopSettings } = await supabase.from("barbershop_settings").select("barbershop_id, name");
    const shopNames: Record<string, string> = {};
    for (const s of shopSettings || []) shopNames[s.barbershop_id] = s.name;

    // Cache evolution configs per barbershop
    const evoConfigCache: Record<string, EvolutionConfig | null> = {};
    const getEvo = async (bsId: string) => {
      if (!(bsId in evoConfigCache)) evoConfigCache[bsId] = await getEvolutionConfig(supabase, bsId);
      return evoConfigCache[bsId];
    };

    if (action === "run-reminders") {
      // 24-HOUR REMINDER
      const { data: appts24 } = await supabase
        .from("appointments")
        .select("id, appointment_time, user_id, guest_name, guest_phone, service_id, barber_id, barbershop_id")
        .eq("appointment_date", tomorrowStr).eq("status", "confirmed").eq("reminder_24h_sent", false);

      if (appts24 && appts24.length > 0) {
        const userIds = [...new Set(appts24.filter(a => a.user_id).map(a => a.user_id))];
        const { data: profiles } = userIds.length
          ? await supabase.from("profiles").select("user_id, full_name, phone").in("user_id", userIds)
          : { data: [] };
        const pMap = Object.fromEntries((profiles || []).map(p => [p.user_id, { name: p.full_name, phone: p.phone }]));

        let sent = 0;
        for (const a of appts24) {
          if (!isEnabled(a.barbershop_id, "reminder_24h")) continue;
          const evo = await getEvo(a.barbershop_id);
          if (!evo) continue;

          const clientName = a.guest_name || pMap[a.user_id]?.name || "Cliente";
          const clientPhone = a.guest_phone || pMap[a.user_id]?.phone;
          if (!clientPhone) continue;

          const shopName = shopNames[a.barbershop_id] || "Barbearia";
          const tpl = getTemplate(a.barbershop_id, "reminder_24h", "Olá {nome}, lembrete: seu agendamento é amanhã ({data}) às {hora}. Te esperamos!");
          const message = applyTemplate(tpl, {
            nome: clientName, hora: a.appointment_time.slice(0, 5),
            data: new Date(tomorrowStr + "T00:00:00").toLocaleDateString("pt-BR"),
            servico: "", barbeiro: "", barbearia: shopName,
          });

          const ok = await sendWhatsApp(evo, clientPhone, message, clientName, "reminder_24h", a.id, a.barbershop_id);
          if (ok) { await supabase.from("appointments").update({ reminder_24h_sent: true }).eq("id", a.id); sent++; }
        }
        results["24h_reminder"] = { found: appts24.length, sent };
      } else {
        results["24h_reminder"] = { found: 0, sent: 0 };
      }

      // 2-HOUR REMINDER
      const { data: appts2h } = await supabase
        .from("appointments")
        .select("id, appointment_time, user_id, guest_name, guest_phone, service_id, barber_id, barbershop_id")
        .eq("appointment_date", todayStr).eq("status", "confirmed").eq("reminder_2h_sent", false);

      if (appts2h && appts2h.length > 0) {
        const userIds = [...new Set(appts2h.filter(a => a.user_id).map(a => a.user_id))];
        const { data: profiles } = userIds.length
          ? await supabase.from("profiles").select("user_id, full_name, phone").in("user_id", userIds)
          : { data: [] };
        const pMap = Object.fromEntries((profiles || []).map(p => [p.user_id, { name: p.full_name, phone: p.phone }]));

        let sent = 0;
        for (const a of appts2h) {
          if (!isEnabled(a.barbershop_id, "reminder_2h")) continue;
          const evo = await getEvo(a.barbershop_id);
          if (!evo) continue;

          const [h, m] = a.appointment_time.split(":").map(Number);
          const diff = h * 60 + m - currentTimeMinutes;
          if (diff <= 120 && diff > 0) {
            const clientName = a.guest_name || pMap[a.user_id]?.name || "Cliente";
            const clientPhone = a.guest_phone || pMap[a.user_id]?.phone;
            if (!clientPhone) continue;

            const shopName = shopNames[a.barbershop_id] || "Barbearia";
            const tpl = getTemplate(a.barbershop_id, "reminder_2h", "Lembrete: seu atendimento será hoje às {hora}. Estamos te aguardando!");
            const message = applyTemplate(tpl, {
              nome: clientName, hora: a.appointment_time.slice(0, 5),
              data: new Date().toLocaleDateString("pt-BR"),
              servico: "", barbeiro: "", barbearia: shopName,
            });

            const ok = await sendWhatsApp(evo, clientPhone, message, clientName, "reminder_2h", a.id, a.barbershop_id);
            if (ok) { await supabase.from("appointments").update({ reminder_2h_sent: true }).eq("id", a.id); sent++; }
          }
        }
        results["2h_reminder"] = { found: appts2h.length, sent };
      } else {
        results["2h_reminder"] = { found: 0, sent: 0 };
      }
    }

    return new Response(JSON.stringify({ success: true, results, timestamp: brNow.toISOString() }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
  } catch (error: unknown) {
    console.error("Auto-reminders error:", error);
    const errorMessage = error instanceof Error ? error.message : "Unknown error";
    return new Response(JSON.stringify({ error: errorMessage }), { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } });
  }
});
