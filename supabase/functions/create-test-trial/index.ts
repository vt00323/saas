import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { z } from "https://esm.sh/zod@3.25.76";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

const requestSchema = z.object({
  email: z.string().email().optional(),
  password: z.string().min(10).max(128).optional(),
  full_name: z.string().min(3).max(80).optional(),
  trial_minutes: z.coerce.number().int().min(1).max(60).optional(),
}).strict();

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
      const { data: ownerCheck, error: ownerError } = await admin.rpc("has_role", { _user_id: user.id, _role: "owner" });
      if (ownerError || ownerCheck !== true) {
        return new Response(JSON.stringify({ error: "Forbidden - owner only" }), { status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" } });
      }
    }

    const admin = createClient(supabaseUrl, serviceRoleKey);
    const parsedBody = requestSchema.safeParse(await req.json().catch(() => ({})));
    if (!parsedBody.success) {
      return new Response(JSON.stringify({ error: "Invalid request body", details: parsedBody.error.flatten().fieldErrors }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const now = Date.now();
    const email = parsedBody.data.email ?? `teste-trial-${now}@teste.com`;
    const password = parsedBody.data.password ?? `Teste@${now}Aa`;
    const fullName = parsedBody.data.full_name ?? "Teste Trial 2min";
    const trialMinutes = parsedBody.data.trial_minutes ?? 2;

    const { data: newUser, error: createErr } = await admin.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: { full_name: fullName }
    });

    if (createErr || !newUser.user) {
      const status = createErr?.message?.toLowerCase().includes("already") ? 409 : 500;
      return new Response(JSON.stringify({ error: "Failed to create user", details: createErr?.message }), {
        status,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const userId = newUser.user.id;

    // Upsert profile
    const { error: profileError } = await admin
      .from("profiles")
      .upsert({ user_id: userId, full_name: fullName, status: "active" }, { onConflict: "user_id" });

    if (profileError) {
      return new Response(JSON.stringify({ error: "Failed to create profile", details: profileError.message }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Create barbershop with short trial
    const trialEndsAt = new Date(Date.now() + trialMinutes * 60 * 1000).toISOString();
    const slug = `teste-trial-${now}`;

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
    const { error: settingsError } = await admin.from("barbershop_settings").insert({ barbershop_id: bs.id, name: "Barbearia Teste Trial" });
    if (settingsError) {
      return new Response(JSON.stringify({ error: "Failed to create barbershop settings", details: settingsError.message }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Link user
    const { error: linkError } = await admin.from("user_barbershops").insert({ user_id: userId, barbershop_id: bs.id, role: "admin" });
    if (linkError) {
      return new Response(JSON.stringify({ error: "Failed to link user to barbershop", details: linkError.message }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Admin role
    const { error: roleError } = await admin.from("user_roles").upsert({ user_id: userId, role: "admin" }, { onConflict: "user_id,role" });
    if (roleError) {
      return new Response(JSON.stringify({ error: "Failed to assign admin role", details: roleError.message }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    return new Response(JSON.stringify({
      success: true,
      email,
      password,
      trial_ends_at: trialEndsAt,
      barbershop_id: bs.id,
      barbershop_slug: slug,
      message: `Conta criada! Trial expira em ${trialMinutes} minutos.`
    }), { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } });

  } catch (err) {
    const message = err instanceof Error ? err.message : "Unexpected error";
    return new Response(JSON.stringify({ error: message }), { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } });
  }
});
