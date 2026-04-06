import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function sanitizeString(str: string, maxLen = 200): string {
  return str.replace(/[<>&"'`\\\/\x00-\x1f]/g, "").trim().slice(0, maxLen);
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const anonKey = Deno.env.get("SUPABASE_ANON_KEY")!;

    // --- AUTH: verify caller is owner ---
    const authHeader = req.headers.get("Authorization");
    if (!authHeader?.startsWith("Bearer ")) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const callerClient = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: authHeader } },
    });

    const { data: { user: authUser }, error: authErr } = await callerClient.auth.getUser();
    if (authErr || !authUser) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    const callerId = authUser.id;

    // Check owner role
    const adminClient = createClient(supabaseUrl, serviceRoleKey);
    const { data: ownerCheck } = await adminClient.from("user_roles").select("id").eq("user_id", callerId).eq("role", "owner").maybeSingle();
    if (!ownerCheck) {
      console.warn(`[SECURITY] Non-owner user ${callerId} attempted owner-actions`);
      await adminClient.from("security_logs").insert({
        user_id: callerId,
        action: "owner_action_attempt",
        resource: "owner-actions",
        status: "denied",
        metadata: { reason: "not_owner" },
      });
      return new Response(JSON.stringify({ error: "Forbidden: owner role required" }), {
        status: 403,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const { action, ...params } = await req.json();

    // ===== CREATE TENANT WITH OWNER =====
    if (action === "create-tenant-with-owner") {
      const { email, password, full_name, phone, barbershop_name } = params;
      if (!email || !password || !barbershop_name) {
        return new Response(JSON.stringify({ error: "email, password e barbershop_name são obrigatórios" }), { status: 400, headers: corsHeaders });
      }

      // Validate inputs
      if (typeof email !== "string" || email.length > 254 || !email.includes("@")) {
        return new Response(JSON.stringify({ error: "Email inválido" }), { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } });
      }
      if (typeof password !== "string" || password.length < 6 || password.length > 128) {
        return new Response(JSON.stringify({ error: "Senha deve ter entre 6 e 128 caracteres" }), { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } });
      }
      const safeName = sanitizeString(barbershop_name, 100);
      if (safeName.length < 2) {
        return new Response(JSON.stringify({ error: "Nome da barbearia muito curto" }), { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } });
      }

      const { data: newUser, error: userErr } = await adminClient.auth.admin.createUser({
        email,
        password,
        email_confirm: true,
        user_metadata: { full_name: sanitizeString(full_name || "", 100), phone: sanitizeString(phone || "", 20), barbershop_name: safeName },
      });

      if (userErr) {
        return new Response(JSON.stringify({ error: userErr.message }), { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } });
      }

      await adminClient.from("owner_logs").insert({
        event_type: "tenant_created",
        description: `Barbearia "${safeName}" criada com dono ${email}`,
        actor: "owner",
        actor_id: callerId,
        severity: "info",
        metadata: { email, barbershop_name: safeName, user_id: newUser.user?.id },
      });

      return new Response(JSON.stringify({ success: true, user_id: newUser.user?.id }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    // ===== RESET USER PASSWORD =====
    if (action === "reset-user-password") {
      const { user_id, custom_password } = params;
      if (!user_id || !UUID_REGEX.test(user_id)) {
        return new Response(JSON.stringify({ error: "user_id inválido" }), { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } });
      }

      const { data: targetUser, error: getUserErr } = await adminClient.auth.admin.getUserById(user_id);
      if (getUserErr || !targetUser?.user?.email) {
        return new Response(JSON.stringify({ error: "Usuário não encontrado" }), { status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" } });
      }

      // If custom_password is provided, set it directly; otherwise generate a random one
      let finalPassword: string;
      if (custom_password && typeof custom_password === "string") {
        if (custom_password.length < 6 || custom_password.length > 128) {
          return new Response(JSON.stringify({ error: "Senha deve ter entre 6 e 128 caracteres" }), { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } });
        }
        finalPassword = custom_password;
      } else {
        // Generate a random 12-char password
        const chars = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789!@#$%";
        const arr = new Uint8Array(12);
        crypto.getRandomValues(arr);
        finalPassword = Array.from(arr, (b) => chars[b % chars.length]).join("");
      }

      const { error: updateErr } = await adminClient.auth.admin.updateUserById(user_id, {
        password: finalPassword,
      });

      if (updateErr) {
        return new Response(JSON.stringify({ error: updateErr.message }), { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } });
      }

      await adminClient.from("owner_logs").insert({
        event_type: "password_reset",
        description: `Senha redefinida para ${targetUser.user.email}${custom_password ? " (senha personalizada)" : " (senha gerada)"}`,
        actor: "owner",
        actor_id: callerId,
        severity: "warning",
        metadata: { target_user_id: user_id, method: custom_password ? "custom" : "generated" },
      });

      return new Response(JSON.stringify({ success: true, generated_password: finalPassword }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    // ===== DISABLE USER =====
    if (action === "disable-user") {
      const { user_id } = params;
      if (!user_id || !UUID_REGEX.test(user_id)) {
        return new Response(JSON.stringify({ error: "user_id inválido" }), { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } });
      }

      // Prevent owner from disabling themselves
      if (user_id === callerId) {
        return new Response(JSON.stringify({ error: "Não é possível desativar seu próprio usuário" }), { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } });
      }

      const { error: banErr } = await adminClient.auth.admin.updateUserById(user_id, { ban_duration: "876000h" });
      if (banErr) {
        return new Response(JSON.stringify({ error: banErr.message }), { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } });
      }

      await adminClient.from("profiles").update({ status: "disabled" }).eq("user_id", user_id);

      await adminClient.from("owner_logs").insert({
        event_type: "user_disabled",
        description: `Usuário ${user_id} desativado`,
        actor: "owner",
        actor_id: callerId,
        severity: "warning",
        metadata: { target_user_id: user_id },
      });

      return new Response(JSON.stringify({ success: true }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    // ===== ENABLE USER =====
    if (action === "enable-user") {
      const { user_id } = params;
      if (!user_id || !UUID_REGEX.test(user_id)) {
        return new Response(JSON.stringify({ error: "user_id inválido" }), { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } });
      }

      const { error: unbanErr } = await adminClient.auth.admin.updateUserById(user_id, { ban_duration: "none" });
      if (unbanErr) {
        return new Response(JSON.stringify({ error: unbanErr.message }), { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } });
      }

      await adminClient.from("profiles").update({ status: "active" }).eq("user_id", user_id);

      await adminClient.from("owner_logs").insert({
        event_type: "user_enabled",
        description: `Usuário ${user_id} reativado`,
        actor: "owner",
        actor_id: callerId,
        severity: "info",
        metadata: { target_user_id: user_id },
      });

      return new Response(JSON.stringify({ success: true }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    // ===== CHANGE USER ROLE =====
    if (action === "change-user-role") {
      const { user_id, barbershop_id, new_role } = params;
      if (!user_id || !UUID_REGEX.test(user_id) || !barbershop_id || !UUID_REGEX.test(barbershop_id) || !new_role) {
        return new Response(JSON.stringify({ error: "Parâmetros inválidos" }), { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } });
      }

      if (!["admin", "staff"].includes(new_role)) {
        return new Response(JSON.stringify({ error: "Role inválida. Use admin ou staff" }), { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } });
      }

      await adminClient.from("user_barbershops").update({ role: new_role }).eq("user_id", user_id).eq("barbershop_id", barbershop_id);
      await adminClient.from("user_roles").delete().eq("user_id", user_id).in("role", ["admin", "staff"]);
      await adminClient.from("user_roles").insert({ user_id, role: new_role }).select();

      await adminClient.from("owner_logs").insert({
        event_type: "role_changed",
        description: `Role do usuário ${user_id} alterada para ${new_role}`,
        actor: "owner",
        actor_id: callerId,
        barbershop_id,
        severity: "info",
        metadata: { target_user_id: user_id, new_role },
      });

      return new Response(JSON.stringify({ success: true }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    // ===== CONFIRM USER EMAIL =====
    if (action === "confirm-user-email") {
      const { user_id } = params;
      if (!user_id || !UUID_REGEX.test(user_id)) {
        return new Response(JSON.stringify({ error: "user_id inválido" }), { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } });
      }

      const { error: confirmErr } = await adminClient.auth.admin.updateUserById(user_id, { email_confirm: true });
      if (confirmErr) {
        return new Response(JSON.stringify({ error: confirmErr.message }), { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } });
      }

      await adminClient.from("owner_logs").insert({
        event_type: "email_confirmed",
        description: `Email do usuário ${user_id} confirmado manualmente`,
        actor: "owner",
        actor_id: callerId,
        severity: "info",
        metadata: { target_user_id: user_id },
      });

      return new Response(JSON.stringify({ success: true }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    // ===== DELETE TENANT (soft delete) =====
    if (action === "delete-tenant") {
      const { barbershop_id } = params;
      if (!barbershop_id || !UUID_REGEX.test(barbershop_id)) {
        return new Response(JSON.stringify({ error: "barbershop_id inválido" }), { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } });
      }

      const { data: shop } = await adminClient.from("barbershops").select("name").eq("id", barbershop_id).maybeSingle();

      await adminClient.from("barbershops").update({
        deleted_at: new Date().toISOString(),
        is_active: false,
        status: "canceled",
      }).eq("id", barbershop_id);

      await adminClient.from("owner_logs").insert({
        event_type: "tenant_deleted",
        description: `Barbearia "${shop?.name || barbershop_id}" excluída (soft delete)`,
        actor: "owner",
        actor_id: callerId,
        barbershop_id,
        severity: "critical",
        metadata: { barbershop_id },
      });

      return new Response(JSON.stringify({ success: true }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    // ===== APPROVE USER =====
    if (action === "approve-user") {
      const { user_id } = params;
      if (!user_id || !UUID_REGEX.test(user_id)) {
        return new Response(JSON.stringify({ error: "user_id inválido" }), { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } });
      }

      const { error: confirmErr } = await adminClient.auth.admin.updateUserById(user_id, { email_confirm: true });
      if (confirmErr) {
        return new Response(JSON.stringify({ error: confirmErr.message }), { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } });
      }

      await adminClient.from("profiles").update({ status: "active" }).eq("user_id", user_id);

      await adminClient.from("owner_logs").insert({
        event_type: "user_approved",
        description: `Usuário ${user_id} aprovado`,
        actor: "owner",
        actor_id: callerId,
        severity: "info",
        metadata: { target_user_id: user_id },
      });

      return new Response(JSON.stringify({ success: true }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    return new Response(JSON.stringify({ error: `Ação desconhecida: ${action}` }), { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } });
  } catch (err) {
    console.error("Owner actions error:", err);
    return new Response(JSON.stringify({ error: err.message }), { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } });
  }
});
