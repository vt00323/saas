import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  // Verify cron secret
  const authHeader = req.headers.get("authorization") || "";
  const cronSecret = Deno.env.get("CRON_SECRET");
  if (cronSecret && !authHeader.includes(cronSecret)) {
    return new Response(JSON.stringify({ error: "Unauthorized" }), {
      status: 401,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  const supabase = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
  );

  try {
    const weekAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();

    // Gather stats
    const [
      { count: successLogins },
      { count: failedLogins },
      { count: newIpLogins },
      { count: newDeviceLogins },
      { count: lockedAccounts },
      { count: fraudEvents },
      { data: highRiskUsers },
      { count: unresolvedAlerts },
    ] = await Promise.all([
      supabase.from("security_logs").select("*", { count: "exact", head: true })
        .eq("action", "login_success").gte("created_at", weekAgo),
      supabase.from("security_logs").select("*", { count: "exact", head: true })
        .eq("action", "login_failed").gte("created_at", weekAgo),
      supabase.from("security_logs").select("*", { count: "exact", head: true })
        .eq("action", "new_ip_login").gte("created_at", weekAgo),
      supabase.from("security_logs").select("*", { count: "exact", head: true })
        .eq("action", "new_device_login").gte("created_at", weekAgo),
      supabase.from("security_logs").select("*", { count: "exact", head: true })
        .eq("action", "account_locked").gte("created_at", weekAgo),
      supabase.from("fraud_events").select("*", { count: "exact", head: true })
        .gte("created_at", weekAgo),
      supabase.from("profiles").select("user_id")
        .in("risk_level", ["high", "blocked"]),
      supabase.from("alerts").select("*", { count: "exact", head: true })
        .eq("resolved", false),
    ]);

    const reportHtml = `
<!DOCTYPE html>
<html>
<head><meta charset="utf-8"><style>
  body { font-family: -apple-system, BlinkMacSystemFont, sans-serif; background: #0a0a0b; color: #e4e4e7; padding: 32px; }
  .container { max-width: 600px; margin: 0 auto; background: #18181b; border-radius: 16px; padding: 32px; }
  h1 { color: #fbbf24; font-size: 20px; margin-bottom: 8px; }
  .subtitle { color: #71717a; font-size: 14px; margin-bottom: 24px; }
  .stat-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; margin-bottom: 24px; }
  .stat { background: #27272a; padding: 16px; border-radius: 12px; }
  .stat-value { font-size: 28px; font-weight: 700; }
  .stat-label { font-size: 12px; color: #a1a1aa; margin-top: 4px; }
  .danger { color: #ef4444; }
  .warning { color: #f59e0b; }
  .success { color: #22c55e; }
  .footer { text-align: center; margin-top: 24px; font-size: 12px; color: #52525b; }
</style></head>
<body>
<div class="container">
  <h1>🔐 Relatório Semanal de Segurança</h1>
  <p class="subtitle">Período: últimos 7 dias</p>
  
  <div class="stat-grid">
    <div class="stat">
      <div class="stat-value success">${successLogins || 0}</div>
      <div class="stat-label">Logins bem-sucedidos</div>
    </div>
    <div class="stat">
      <div class="stat-value ${(failedLogins || 0) > 20 ? 'danger' : 'warning'}">${failedLogins || 0}</div>
      <div class="stat-label">Tentativas de login falhas</div>
    </div>
    <div class="stat">
      <div class="stat-value warning">${newIpLogins || 0}</div>
      <div class="stat-label">Logins de IPs novos</div>
    </div>
    <div class="stat">
      <div class="stat-value warning">${newDeviceLogins || 0}</div>
      <div class="stat-label">Dispositivos novos</div>
    </div>
    <div class="stat">
      <div class="stat-value ${(lockedAccounts || 0) > 0 ? 'danger' : 'success'}">${lockedAccounts || 0}</div>
      <div class="stat-label">Contas bloqueadas</div>
    </div>
    <div class="stat">
      <div class="stat-value ${(fraudEvents || 0) > 0 ? 'danger' : 'success'}">${fraudEvents || 0}</div>
      <div class="stat-label">Eventos de fraude</div>
    </div>
    <div class="stat">
      <div class="stat-value ${(highRiskUsers?.length || 0) > 0 ? 'danger' : 'success'}">${highRiskUsers?.length || 0}</div>
      <div class="stat-label">Usuários em risco elevado</div>
    </div>
    <div class="stat">
      <div class="stat-value ${(unresolvedAlerts || 0) > 0 ? 'warning' : 'success'}">${unresolvedAlerts || 0}</div>
      <div class="stat-label">Alertas não resolvidos</div>
    </div>
  </div>

  <div class="footer">
    OppsEvo SaaS — Relatório automático de segurança<br>
    Gerado em ${new Date().toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo" })}
  </div>
</div>
</body></html>`;

    // Log the report generation
    await supabase.from("owner_logs").insert({
      event_type: "security_report_sent",
      description: `Relatório semanal: ${successLogins || 0} logins, ${failedLogins || 0} falhas, ${fraudEvents || 0} fraudes`,
      severity: "info",
      actor: "system",
      metadata: {
        success_logins: successLogins || 0,
        failed_logins: failedLogins || 0,
        new_ip_logins: newIpLogins || 0,
        new_device_logins: newDeviceLogins || 0,
        locked_accounts: lockedAccounts || 0,
        fraud_events: fraudEvents || 0,
      },
    });

    return new Response(
      JSON.stringify({
        ok: true,
        report_html: reportHtml,
        stats: {
          success_logins: successLogins || 0,
          failed_logins: failedLogins || 0,
          new_ip_logins: newIpLogins || 0,
          new_device_logins: newDeviceLogins || 0,
          locked_accounts: lockedAccounts || 0,
          fraud_events: fraudEvents || 0,
          high_risk_users: highRiskUsers?.length || 0,
          unresolved_alerts: unresolvedAlerts || 0,
        },
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (err) {
    console.error("Weekly report error:", err);
    return new Response(JSON.stringify({ error: "Internal error" }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
