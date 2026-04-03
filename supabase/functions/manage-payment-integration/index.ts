import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader?.startsWith("Bearer ")) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const supabaseAuth = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_ANON_KEY")!,
      { global: { headers: { Authorization: authHeader } } }
    );

    const { data: { user: authUser }, error: authErr } = await supabaseAuth.auth.getUser();
    if (authErr || !authUser) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const userId = authUser.id;

    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
    );

    const body = await req.json();
    const { action, barbershop_id, access_token, public_key } = body;

    if (!barbershop_id || !UUID_REGEX.test(barbershop_id)) {
      return new Response(JSON.stringify({ error: "barbershop_id inválido" }), {
        status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const validActions = ["connect", "disconnect", "status"];
    if (!action || !validActions.includes(action)) {
      return new Response(JSON.stringify({ error: "Ação inválida" }), {
        status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const { data: isAdmin } = await supabase.rpc("is_barbershop_admin", { _user_id: userId, _barbershop_id: barbershop_id });
    const { data: isOwner } = await supabase.rpc("is_owner", { _user_id: userId });

    if (!isAdmin && !isOwner) {
      await supabase.from("security_logs").insert({
        user_id: userId, barbershop_id,
        action: "manage_payment_integration", resource: `integrations/${barbershop_id}`,
        status: "denied", metadata: { reason: "not_admin_or_owner" },
      });
      return new Response(JSON.stringify({ error: "Sem permissão" }), {
        status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (action === "connect") {
      if (!access_token || typeof access_token !== "string" || access_token.trim().length < 10 || access_token.trim().length > 500) {
        return new Response(JSON.stringify({ error: "Access Token inválido" }), {
          status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      // Validate with Mercado Pago
      const mpRes = await fetch("https://api.mercadopago.com/users/me", {
        headers: { Authorization: `Bearer ${access_token.trim()}` },
      });
      if (!mpRes.ok) {
        return new Response(
          JSON.stringify({ error: "Access Token inválido. Verifique suas credenciais no Mercado Pago." }),
          { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
      const mpUser = await mpRes.json();

      // Save to integrations table ONLY (single source of truth)
      const config: Record<string, string> = { access_token: access_token.trim() };
      if (public_key?.trim()) {
        config.public_key = public_key.trim().slice(0, 200);
      }

      const { error: intError } = await supabase
        .from("integrations")
        .upsert(
          { barbershop_id, type: "mercado_pago", config, status: "active" },
          { onConflict: "barbershop_id,type" }
        );

      if (intError) {
        console.error("Upsert error:", intError);
        return new Response(JSON.stringify({ error: "Erro ao salvar integração" }), {
          status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      return new Response(
        JSON.stringify({ success: true, mp_user: { nickname: mpUser.nickname, email: mpUser.email } }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    if (action === "disconnect") {
      await supabase
        .from("integrations")
        .upsert(
          { barbershop_id, type: "mercado_pago", config: {}, status: "inactive" },
          { onConflict: "barbershop_id,type" }
        );

      return new Response(JSON.stringify({ success: true }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (action === "status") {
      const { data: intData } = await supabase
        .from("integrations")
        .select("id, status, created_at, updated_at")
        .eq("barbershop_id", barbershop_id)
        .eq("type", "mercado_pago")
        .maybeSingle();

      return new Response(JSON.stringify({
        integration: intData
          ? { ...intData, status: intData.status === "active" ? "connected" : "disconnected" }
          : null
      }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    return new Response(JSON.stringify({ error: "Ação inválida" }), {
      status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (err) {
    console.error("Error:", err);
    return new Response(JSON.stringify({ error: "Erro interno" }), {
      status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
