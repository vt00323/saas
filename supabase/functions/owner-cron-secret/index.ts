import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader?.startsWith("Bearer ")) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), { status: 401, headers: corsHeaders });
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseAnon = Deno.env.get("SUPABASE_ANON_KEY")!;
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

    const userClient = createClient(supabaseUrl, supabaseAnon, {
      global: { headers: { Authorization: authHeader } },
    });

    const { data: claims, error: claimsErr } = await userClient.auth.getUser();
    if (claimsErr || !claims?.user) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), { status: 401, headers: corsHeaders });
    }

    const userId = claims.user.id;
    const adminClient = createClient(supabaseUrl, serviceKey);
    const { data: isOwner } = await adminClient.rpc("has_role", { _user_id: userId, _role: "owner" });
    if (!isOwner) {
      return new Response(JSON.stringify({ error: "Forbidden" }), { status: 403, headers: corsHeaders });
    }

    const { action } = await req.json();

    if (action === "status") {
      // Check ENV first, then DB (owner_settings) as persistent fallback
      const envSecret = Deno.env.get("CRON_SECRET");
      if (envSecret && envSecret.length > 0) {
        return new Response(JSON.stringify({ configured: true, masked: "••••••••" + envSecret.slice(-8) }), {
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      // Check owner_settings for stored secret
      const { data: setting } = await adminClient
        .from("owner_settings")
        .select("value")
        .eq("key", "cron_secret")
        .maybeSingle();

      const storedSecret = setting?.value && typeof setting.value === "object" && "secret" in (setting.value as Record<string, unknown>)
        ? (setting.value as Record<string, string>).secret
        : null;

      const configured = !!storedSecret && storedSecret.length > 0;
      const masked = configured ? "••••••••" + storedSecret!.slice(-8) : "";

      return new Response(JSON.stringify({ configured, masked }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (action === "generate") {
      const bytes = new Uint8Array(32);
      crypto.getRandomValues(bytes);
      const hex = Array.from(bytes).map((b) => b.toString(16).padStart(2, "0")).join("");

      // Store in owner_settings for persistent access
      await adminClient
        .from("owner_settings")
        .upsert(
          { key: "cron_secret", value: { secret: hex, generated_at: new Date().toISOString() } },
          { onConflict: "key" }
        );

      // Audit log
      await adminClient.from("owner_logs").insert({
        event_type: "cron_secret_generated",
        description: "Novo CRON Secret gerado e armazenado.",
        actor: "owner",
        actor_id: userId,
        severity: "warning",
        metadata: { masked: "••••••••" + hex.slice(-8) },
      });

      return new Response(
        JSON.stringify({
          success: true,
          secret: hex,
          masked: "••••••••" + hex.slice(-8),
        }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    if (action === "revoke") {
      // Remove from owner_settings
      await adminClient
        .from("owner_settings")
        .upsert(
          { key: "cron_secret", value: { secret: null, revoked_at: new Date().toISOString() } },
          { onConflict: "key" }
        );

      await adminClient.from("owner_logs").insert({
        event_type: "cron_secret_revoked",
        description: "CRON Secret revogado.",
        actor: "owner",
        actor_id: userId,
        severity: "warning",
        metadata: {},
      });

      return new Response(JSON.stringify({ success: true }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    return new Response(JSON.stringify({ error: "Invalid action" }), { status: 400, headers: corsHeaders });
  } catch (err) {
    return new Response(JSON.stringify({ error: "Internal error" }), { status: 500, headers: corsHeaders });
  }
});
