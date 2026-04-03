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
    const authHeader = req.headers.get("authorization");
    if (!authHeader) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
    );

    // Verify user from auth header
    const anonClient = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_ANON_KEY")!,
      { global: { headers: { authorization: authHeader } } }
    );

    const { data: { user }, error: authError } = await anonClient.auth.getUser();
    if (authError || !user) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Gather all user data
    const [profileRes, appointmentsRes, consentsRes] = await Promise.all([
      supabase.from("profiles").select("full_name, phone, birth_date, created_at").eq("user_id", user.id).maybeSingle(),
      supabase.from("appointments").select("appointment_date, appointment_time, status, created_at").eq("user_id", user.id).order("created_at", { ascending: false }).limit(500),
      supabase.from("consent_logs").select("terms_version, accepted_at").eq("user_id", user.id).order("accepted_at", { ascending: false }),
    ]);

    const exportData = {
      exported_at: new Date().toISOString(),
      user: {
        email: user.email,
        profile: profileRes.data,
      },
      appointments: appointmentsRes.data || [],
      consent_history: consentsRes.data || [],
    };

    const jsonStr = JSON.stringify(exportData, null, 2);
    const fileName = `exports/${user.id}/${Date.now()}_data_export.json`;

    // Upload to storage
    const { error: uploadError } = await supabase.storage
      .from("user-exports")
      .upload(fileName, new Blob([jsonStr], { type: "application/json" }), {
        contentType: "application/json",
        upsert: true,
      });

    let downloadUrl = "";
    if (!uploadError) {
      const { data: signedUrl } = await supabase.storage
        .from("user-exports")
        .createSignedUrl(fileName, 86400); // 24h
      downloadUrl = signedUrl?.signedUrl || "";
    }

    // Update the export request
    const expiresAt = new Date(Date.now() + 86400 * 1000).toISOString();
    await supabase
      .from("data_export_requests")
      .update({
        status: downloadUrl ? "ready" : "error",
        download_url: downloadUrl || null,
        expires_at: expiresAt,
      })
      .eq("user_id", user.id)
      .eq("status", "pending")
      .order("created_at", { ascending: false })
      .limit(1);

    // Log
    await supabase.from("security_logs").insert({
      user_id: user.id,
      action: "data_export",
      resource: "lgpd",
      status: "allowed",
      metadata: { file: fileName },
    });

    return new Response(
      JSON.stringify({ ok: true, download_url: downloadUrl }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (err) {
    console.error("Export error:", err);
    return new Response(JSON.stringify({ error: "Internal error" }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
