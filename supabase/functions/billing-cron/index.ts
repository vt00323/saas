import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-cron-secret',
};

let lastExecution = 0;
const MIN_INTERVAL_MS = 30_000;

async function getCronSecret(): Promise<string | null> {
  // Prefer ENV, fallback to owner_settings DB
  const envSecret = Deno.env.get("CRON_SECRET");
  if (envSecret && envSecret.length > 0) return envSecret;

  try {
    const svc = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
    const { data } = await svc
      .from("owner_settings")
      .select("value")
      .eq("key", "cron_secret")
      .maybeSingle();
    const val = data?.value as Record<string, string> | null;
    return val?.secret || null;
  } catch {
    return null;
  }
}

async function validateCaller(req: Request): Promise<{ ok: boolean; error?: string; status?: number }> {
  const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;

  const cronSecret = req.headers.get("x-cron-secret");
  if (cronSecret) {
    const expected = await getCronSecret();
    if (expected && cronSecret === expected) return { ok: true };
    return { ok: false, error: "Unauthorized: invalid cron secret", status: 401 };
  }

  const authHeader = req.headers.get("Authorization");
  if (!authHeader?.startsWith("Bearer ")) return { ok: false, error: "Unauthorized", status: 401 };

  try {
    const supabaseAuth = createClient(SUPABASE_URL, Deno.env.get("SUPABASE_ANON_KEY")!, {
      global: { headers: { Authorization: authHeader } },
    });
    const { data: { user }, error } = await supabaseAuth.auth.getUser();
    if (error || !user) return { ok: false, error: "Unauthorized", status: 401 };
    const svc = createClient(SUPABASE_URL, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
    const { data: ownerCheck } = await svc.rpc("is_owner", { _user_id: user.id });
    if (!ownerCheck) return { ok: false, error: "Forbidden", status: 403 };
    return { ok: true };
  } catch {
    return { ok: false, error: "Unauthorized", status: 401 };
  }
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: corsHeaders });

  const now = Date.now();
  if (now - lastExecution < MIN_INTERVAL_MS) {
    return new Response(JSON.stringify({ error: "Rate limited. Try again in 30s." }), {
      status: 429,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  const auth = await validateCaller(req);
  if (!auth.ok) {
    return new Response(JSON.stringify({ error: auth.error }), {
      status: auth.status || 401,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  lastExecution = now;

  const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
  const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

  const results = {
    billing_cycle: null as unknown,
    retry_queue: null as unknown,
    card_charges: null as unknown,
    snapshots: false,
    errors: [] as string[],
  };

  try {
    // 1. Run billing cycle (generate invoices)
    try {
      const { data, error } = await supabase.rpc("process_billing_cycle");
      if (error) throw error;
      results.billing_cycle = data;
    } catch (err) {
      results.errors.push(`Billing cycle: ${String(err)}`);
    }

    // 2. Process card charges for pending card invoices
    try {
      const cronSecretForCharge = await getCronSecret();
      const chargeResponse = await fetch(`${SUPABASE_URL}/functions/v1/billing-charge`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-cron-secret": cronSecretForCharge || "",
        },
        body: JSON.stringify({}),
      });
      if (chargeResponse.ok) {
        results.card_charges = await chargeResponse.json();
      } else {
        results.errors.push(`Card charges: HTTP ${chargeResponse.status}`);
      }
    } catch (err) {
      results.errors.push(`Card charges: ${String(err)}`);
    }

    // 3. Run retry queue
    try {
      const { data, error } = await supabase.rpc("process_retry_queue");
      if (error) throw error;
      results.retry_queue = data;
    } catch (err) {
      results.errors.push(`Retry queue: ${String(err)}`);
    }

    // 4. Snapshot metrics
    try {
      await supabase.rpc("snapshot_saas_metrics");
      results.snapshots = true;
    } catch (err) {
      results.errors.push(`Snapshot: ${String(err)}`);
    }

    // 5. Apply scheduled downgrades
    try {
      const { data: subsWithDowngrade } = await supabase
        .from("billing_subscriptions")
        .select("barbershop_id, current_period_end")
        .not("scheduled_plan_id", "is", null);

      if (subsWithDowngrade) {
        for (const sub of subsWithDowngrade) {
          if (sub.current_period_end && new Date(sub.current_period_end) <= new Date()) {
            try {
              await supabase.rpc("apply_scheduled_downgrade", { _barbershop_id: sub.barbershop_id });
            } catch (e) {
              results.errors.push(`Downgrade ${sub.barbershop_id}: ${String(e)}`);
            }
          }
        }
      }
    } catch (err) {
      results.errors.push(`Scheduled downgrades: ${String(err)}`);
    }

    // 6. Expire trials before billing cycle processes them
    try { await supabase.rpc("expire_trials"); } catch { /* non-critical */ }

    // 7. Non-critical maintenance
    try { await supabase.rpc("check_system_alerts"); } catch { /* non-critical */ }
    try { await supabase.rpc("decay_risk_scores"); } catch { /* non-critical */ }
    try { await supabase.rpc("cleanup_old_request_logs"); } catch { /* non-critical */ }

    // Log execution
    await supabase.from("owner_logs").insert({
      event_type: "billing_cron_executed",
      description: `Billing cron executado com sucesso`,
      severity: "info",
      actor: "system",
      metadata: results,
    });

    return new Response(JSON.stringify({ success: true, results }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (error) {
    console.error("Billing cron error:", error);
    return new Response(JSON.stringify({ error: String(error) }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
