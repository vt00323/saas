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
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

    // Only allow service role
    const authHeader = req.headers.get("Authorization") || "";
    const token = authHeader.replace("Bearer ", "");
    
    if (token !== serviceRoleKey) {
      // Check if caller is owner
      const anonKey = Deno.env.get("SUPABASE_ANON_KEY")!;
      const callerClient = createClient(supabaseUrl, anonKey, { global: { headers: { Authorization: authHeader } } });
      const { data: { user }, error } = await callerClient.auth.getUser();
      if (error || !user) {
        return new Response(JSON.stringify({ error: "Unauthorized" }), { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } });
      }
      const admin = createClient(supabaseUrl, serviceRoleKey);
      const { data: ownerCheck } = await admin.from("user_roles").select("id").eq("user_id", user.id).eq("role", "owner").maybeSingle();
      if (!ownerCheck) {
        return new Response(JSON.stringify({ error: "Forbidden - owner only" }), { status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" } });
      }
    }

    const admin = createClient(supabaseUrl, serviceRoleKey);
    const body = await req.json().catch(() => ({}));
    const email = body.email || "teste-trial2min@teste.com";
    const password = body.password || "Teste@123456";
    const trialMinutes = body.trial_minutes || 2;

    // Create or get user
    let userId: string;
    const { data: existingUsers } = await admin.auth.admin.listUsers({ page: 1, perPage: 50 });
    const existing = existingUsers?.users?.find((u: any) => u.email === email);

    if (existing) {
      userId = existing.id;
    } else {
      const { data: newUser, error: createErr } = await admin.auth.admin.createUser({
        email,
        password,
        email_confirm: true,
        user_metadata: { full_name: "Teste Trial 2min" }
      });
      if (createErr || !newUser.user) {
        return new Response(JSON.stringify({ error: "Failed to create user", details: createErr?.message }), { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } });
      }
      userId = newUser.user.id;
    }

    // Upsert profile
    await admin.from("profiles").upsert({ user_id: userId, full_name: "Teste Trial 2min", status: "active" }, { onConflict: "user_id" });

    // Create barbershop with short trial
    const trialEndsAt = new Date(Date.now() + trialMinutes * 60 * 1000).toISOString();
    const slug = "teste-trial-" + Date.now();

    const { data: bs, error: bsErr } = await admin.from("barbershops").insert({
      name: "Barbearia Teste Trial",
      slug,
      plan_id: "0940f5a7-abe3-4bb0-b57a-e22e79816889",
      status: "trial",
      is_active: true,
      trial_ends_at: trialEndsAt
    }).select("id").single();

    if (bsErr || !bs) {
      return new Response(JSON.stringify({ error: "Failed to create barbershop", details: bsErr?.message }), { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    // Settings
    await admin.from("barbershop_settings").insert({ barbershop_id: bs.id, name: "Barbearia Teste Trial" });

    // Link user
    await admin.from("user_barbershops").upsert({ user_id: userId, barbershop_id: bs.id, role: "admin" }, { onConflict: "user_id,barbershop_id" });

    // Admin role
    await admin.from("user_roles").upsert({ user_id: userId, role: "admin" }, { onConflict: "user_id,role" });

    return new Response(JSON.stringify({
      success: true,
      email,
      password,
      trial_ends_at: trialEndsAt,
      barbershop_id: bs.id,
      message: `Conta criada! Trial expira em ${trialMinutes} minutos.`
    }), { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } });

  } catch (err) {
    return new Response(JSON.stringify({ error: err.message }), { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } });
  }
});
