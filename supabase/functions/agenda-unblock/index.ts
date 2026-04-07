import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

/**
 * Cron job to auto-unblock barbershop agendas that have expired temporary blocks.
 * Reads blocking_message for scheduled unblock timestamps.
 * Expected to run every minute via pg_cron.
 */
Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
  const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

  // Auth: accept cron secret or anon key (for pg_cron)
  const authHeader = req.headers.get("authorization") || "";
  const cronSecret = Deno.env.get("CRON_SECRET");
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY") || "";

  // Allow cron secret, anon key (from pg_cron), or service role
  const token = authHeader.replace("Bearer ", "");
  const isAuthorized = 
    (cronSecret && token === cronSecret) ||
    token === anonKey ||
    token === SUPABASE_SERVICE_ROLE_KEY;

  if (!isAuthorized) {
    return new Response(JSON.stringify({ error: "Unauthorized" }), {
      status: 401,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

  try {
    // Find all blocked barbershops
    const { data: blocked, error } = await supabase
      .from("barbershops")
      .select("id, name, blocking_message")
      .eq("booking_blocked", true)
      .is("deleted_at", null);

    if (error) {
      console.error("Query error:", error.message);
      return new Response(JSON.stringify({ error: "Query failed" }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (!blocked || blocked.length === 0) {
      return new Response(JSON.stringify({ unblocked: 0 }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const now = new Date();
    let unblockedCount = 0;

    // Pattern: "Agenda pausada até DD/MM às HH:mm"
    const datePattern = /até\s+(\d{2})\/(\d{2})\s+às\s+(\d{2}):(\d{2})/;

    for (const shop of blocked) {
      if (!shop.blocking_message) continue;

      const match = shop.blocking_message.match(datePattern);
      if (!match) continue;

      const [, day, month, hour, minute] = match;
      const year = now.getFullYear();
      const unblockDate = new Date(year, parseInt(month) - 1, parseInt(day), parseInt(hour), parseInt(minute));

      // Handle year wrap (e.g., message from Dec, now Jan)
      if (unblockDate.getTime() < now.getTime() - 30 * 24 * 60 * 60 * 1000) {
        unblockDate.setFullYear(year + 1);
      }

      if (now >= unblockDate) {
        const { error: updateErr } = await supabase
          .from("barbershops")
          .update({ booking_blocked: false, blocking_message: null })
          .eq("id", shop.id);

        if (!updateErr) {
          unblockedCount++;
          // Log the auto-unblock
          await supabase.from("activity_logs").insert({
            action: "auto_unblock",
            entity_type: "barbershop",
            entity_id: shop.id,
            description: `Agenda desbloqueada automaticamente para ${shop.name}`,
            barbershop_id: shop.id,
          });
        }
      }
    }

    return new Response(JSON.stringify({ unblocked: unblockedCount, checked: blocked.length }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });

  } catch (err) {
    console.error("agenda-unblock error:", String(err));
    return new Response(JSON.stringify({ error: "Internal error" }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
