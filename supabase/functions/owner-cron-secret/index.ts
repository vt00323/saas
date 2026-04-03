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
      // Check ENV first, then DB as legacy fallback
      const envSecret = Deno.env.get("CRON_SECRET");
      const configured = !!envSecret && envSecret.length > 0;
      const masked = configured ? "••••••••" + envSecret.slice(-8) : "";

      return new Response(JSON.stringify({ configured, masked }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (action === "generate") {
      const bytes = new Uint8Array(32);
      crypto.getRandomValues(bytes);
      const hex = Array.from(bytes).map((b) => b.toString(16).padStart(2, "0")).join("");

      // Store ONLY in owner_logs for audit trail - the actual secret must be set as ENV
      await adminClient.from("owner_logs").insert({
        event_type: "cron_secret_generated",
        description: "Novo CRON Secret gerado. Configure como variável de ambiente CRON_SECRET.",
        actor: "owner",
        actor_id: userId,
        severity: "warning",
        metadata: { masked: "••••••••" + hex.slice(-8), instruction: "Set as CRON_SECRET env var" },
      });

      // Return the secret ONE TIME so the owner can copy and configure it as ENV
      return new Response(
        JSON.stringify({
          success: true,
          secret: hex,
          masked: "••••••••" + hex.slice(-8),
          instruction: "Copie este secret e configure-o como variável de ambiente CRON_SECRET. Ele não será exibido novamente.",
        }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    if (action === "revoke") {
      await adminClient.from("owner_logs").insert({
        event_type: "cron_secret_revoked",
        description: "CRON Secret revogado. Remova a variável de ambiente CRON_SECRET.",
        actor: "owner",
        actor_id: userId,
        severity: "warning",
        metadata: { instruction: "Remove CRON_SECRET env var" },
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
