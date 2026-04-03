import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const MP_TIMEOUT_MS = 8000;

async function getActiveIntegration(supabase: any, barbershopId: string) {
  const { data } = await supabase
    .from("integrations")
    .select("config, status")
    .eq("barbershop_id", barbershopId)
    .eq("type", "mercado_pago")
    .eq("status", "active")
    .maybeSingle();
  return data;
}

async function logPayment(supabase: any, entry: Record<string, unknown>) {
  try {
    await supabase.from("payment_logs").insert(entry);
  } catch (e) {
    console.error("payment_logs insert error:", e);
  }
}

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

    const { pedido_id } = await req.json();
    if (!pedido_id || !UUID_REGEX.test(pedido_id)) {
      return new Response(
        JSON.stringify({ error: "pedido_id inválido" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
    );

    const { data: pedido, error: fetchError } = await supabase
      .from("pedidos")
      .select("id, payment_id, status, payment_method, barbershop_id, amount")
      .eq("id", pedido_id)
      .single();

    if (fetchError || !pedido) {
      return new Response(
        JSON.stringify({ error: "Pedido não encontrado" }),
        { status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Tenant validation
    const { data: userShops } = await supabase.rpc("get_user_barbershop_ids", { _user_id: userId });
    const { data: isOwner } = await supabase.rpc("is_owner", { _user_id: userId });
    const belongsToTenant = isOwner || (Array.isArray(userShops) && userShops.includes(pedido.barbershop_id));

    if (!belongsToTenant) {
      console.warn(`[SECURITY] User ${userId} tried to cancel pedido ${pedido_id} from barbershop ${pedido.barbershop_id}`);
      await supabase.from("security_logs").insert({
        user_id: userId, barbershop_id: pedido.barbershop_id,
        action: "cancel_pedido", resource: `pedidos/${pedido_id}`,
        status: "denied", metadata: { reason: "cross_tenant_access" },
      });
      return new Response(
        JSON.stringify({ error: "Sem permissão" }),
        { status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    if (pedido.status === "cancelado" || pedido.status === "pago") {
      return new Response(
        JSON.stringify({ message: "Pedido já está " + pedido.status }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Cancel on Mercado Pago if there's a payment_id
    if (pedido.payment_id) {
      const integration = await getActiveIntegration(supabase, pedido.barbershop_id);
      const MP_TOKEN = integration?.config?.access_token || null;

      if (MP_TOKEN) {
        try {
          const controller = new AbortController();
          const timer = setTimeout(() => controller.abort(), MP_TIMEOUT_MS);
          await fetch(
            `https://api.mercadopago.com/v1/payments/${pedido.payment_id}`,
            {
              method: "PUT",
              headers: {
                Authorization: `Bearer ${MP_TOKEN}`,
                "Content-Type": "application/json",
              },
              body: JSON.stringify({ status: "cancelled" }),
              signal: controller.signal,
            }
          );
          clearTimeout(timer);
        } catch (mpErr) {
          console.error("MP cancel error (non-blocking):", mpErr);
        }
      }
    }

    const { error: updateError } = await supabase
      .from("pedidos")
      .update({ status: "cancelado" })
      .eq("id", pedido_id);

    if (updateError) {
      console.error("Update error:", updateError);
      return new Response(
        JSON.stringify({ error: "Erro ao cancelar pedido" }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Log cancellation
    await logPayment(supabase, {
      barbershop_id: pedido.barbershop_id,
      pedido_id: pedido.id,
      amount: Number(pedido.amount || 0),
      method: pedido.payment_method,
      status: "cancelado",
      source: "cancel",
      metadata: { cancelled_by: userId },
    });

    return new Response(
      JSON.stringify({ success: true, message: "Pedido cancelado" }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (err) {
    console.error("Unexpected error:", err);
    return new Response(
      JSON.stringify({ error: "Erro interno do servidor" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
