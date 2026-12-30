import { useState, useEffect, useRef } from "react";
import type { User as AuthUser } from "@supabase/supabase-js";
import { useQuery } from "@tanstack/react-query";
import SocialSignInButtons from "@/components/auth/SocialSignInButtons";
import { fetchSocialProviders, getSafeLoginRedirect, isNewSocialAccount, SOCIAL_REGISTRATION_KEY } from "@/lib/socialSignIn";
import { useNavigate, Link, useSearchParams } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { Shield, ShieldBan, User, ChevronLeft, MessageCircle, Clock, ArrowUpRight, Eye, EyeOff } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { useTenant, getLastBarbershopId, clearStoredRouteAccessState } from "@/contexts/TenantContext";
import { useAuth } from "@/contexts/AuthContext";
import { generateDeviceFingerprint } from "@/lib/deviceFingerprint";
import { clearSupabaseAuthStorage } from "@/lib/authStorage";
import MfaVerifyStep from "@/components/security/MfaVerifyStep";
import { getPendingBarbershopSetup } from "@/lib/pendingBarbershopSetup";

type LoginMode = "select" | "client" | "admin";

type BlockedNotice = {
  title: string;
  description: string;
  contactLabel?: string;
  contactMessage?: string;
};

const LoginPage = () => {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [mode, setMode] = useState<LoginMode>(() => {
    const value = new URLSearchParams(window.location.search).get("mode");
    return value === "admin" || value === "client" ? value : "select";
  });
  const [showPassword, setShowPassword] = useState(false);
  const [socialLoading, setSocialLoading] = useState<"google" | "apple" | null>(null);
  const oauthHandled = useRef(false);
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const redirect = getSafeLoginRedirect(searchParams.get("redirect"));
  const isOAuthReturn = searchParams.get("oauth") === "return";
  const { data: socialProviders, isLoading: providersLoading, isError: providersError, refetch: refetchProviders } = useQuery({
    queryKey: ["social-sign-in-providers"],
    queryFn: fetchSocialProviders,
    staleTime: 60_000,
    retry: 1,
  });
  const { toast } = useToast();
  const { setTenant, clearTenant } = useTenant();
  const { user, isAdmin, loading: authLoading, isApproved } = useAuth();
  const [blockedNotice, setBlockedNotice] = useState<BlockedNotice | null>(null);
  const [mfaRequired, setMfaRequired] = useState(false);
  const [pendingLoginData, setPendingLoginData] = useState<any>(null);
  const isLoggingInRef = useRef(false);
  const supportWhatsApp = "5500000000000";

  const signOutAndResetAccess = async () => {
    clearTenant();
    clearStoredRouteAccessState();

    try {
      await supabase.auth.signOut({ scope: "global" });
    } finally {
      clearSupabaseAuthStorage();
    }
  };

  // Redirecionar se já estiver logado (aguardar loading para evitar race condition)
  useEffect(() => {
    if (isOAuthReturn || mfaRequired || blockedNotice || localStorage.getItem("auth_blocked_reason")) return;

    if (!authLoading && user && isApproved && !isLoggingInRef.current) {
      const checkRedirect = async () => {
        const { data: isOwnerRole } = await supabase.rpc("has_role", {
          _user_id: user.id,
          _role: "owner" as const,
        });
        if (isOwnerRole) {
          clearTenant();
          clearStoredRouteAccessState();
          navigate(redirect || "/owner", { replace: true });
          return;
        }
        if (isAdmin) {
          navigate(redirect || "/admin");
          return;
        }

        const pendingSetup = getPendingBarbershopSetup();
        const hasPendingBarbershop = !!pendingSetup && (!pendingSetup.userId || pendingSetup.userId === user.id);
        const lastLoginMode = localStorage.getItem("last_login_mode");

        const { data: links } = await supabase
          .from("user_barbershops")
          .select("barbershop_id")
          .eq("user_id", user.id)
          .limit(1);

        if (!links || links.length === 0) {
          if (hasPendingBarbershop) {
            navigate("/selecionar-barbearia");
          } else if (lastLoginMode === "admin") {
            navigate("/criar-barbearia");
          } else {
            navigate(redirect || "/selecionar-barbearia");
          }
        } else {
          navigate(redirect || "/");
        }
      };
      checkRedirect();
    }
  }, [user, isAdmin, isApproved, authLoading, navigate, redirect, blockedNotice, clearTenant, isOAuthReturn, mfaRequired]);

  useEffect(() => {
    const blockedReason = localStorage.getItem("auth_blocked_reason");
    if (blockedReason === "inactive_profile") {
      setBlockedNotice({
        title: "Acesso bloqueado",
        description:
          "Sua conta ainda não foi aprovada ou foi desativada pelo proprietário do sistema. Aguarde a liberação ou entre em contato com o suporte.",
        contactLabel: "Entrar em contato com suporte",
        contactMessage: "Olá, minha conta foi bloqueada e preciso de suporte para liberação.",
      });
      localStorage.removeItem("auth_blocked_reason");
      return;
    }

    if (blockedReason === "disabled_profile") {
      setBlockedNotice({
        title: "Conta bloqueada",
        description:
          "Seu acesso foi removido desta barbearia e sua sessão foi encerrada em todas as áreas. Se precisar de ajuda, fale com o barbeiro ou com o suporte.",
        contactLabel: "Falar com barbeiro/suporte",
        contactMessage: "Olá, meu acesso foi bloqueado na barbearia e preciso verificar minha liberação.",
      });
      localStorage.removeItem("auth_blocked_reason");
      return;
    }

    if (blockedReason === "missing_admin_permission") {
      setBlockedNotice({
        title: "Sem permissão administrativa",
        description:
          "Esta conta de barbeiro não possui acesso ao painel administrativo. Se for necessário, fale com o suporte para ajustar sua permissão.",
      });
      localStorage.removeItem("auth_blocked_reason");
    }
  }, []);

  const openSupport = () => {
    window.open(
      `https://wa.me/${supportWhatsApp}?text=${encodeURIComponent(blockedNotice?.contactMessage || "Olá, minha conta foi bloqueada e preciso de suporte para liberação.")}`,
      "_blank"
    );
  };

  const [loginCooldown, setLoginCooldown] = useState(0);

  // Cooldown countdown timer
  useEffect(() => {
    if (loginCooldown <= 0) return;
    const interval = setInterval(() => {
      setLoginCooldown((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => clearInterval(interval);
  }, [loginCooldown]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loginCooldown > 0) return;
    setLoading(true);
    isLoggingInRef.current = true;
    localStorage.setItem("last_login_mode", mode);


    try {

    // SECURITY LAYER 1: Check brute force protection
    try {
      const { data: rlCheck } = await supabase.rpc("check_login_attempt" as any, { _email: email });
      if (rlCheck) {
        const check = typeof rlCheck === "string" ? JSON.parse(rlCheck) : rlCheck;
        if (check.blocked) {
          setLoading(false);
          setBlockedNotice({
            title: "Conta bloqueada",
            description: "Sua conta foi bloqueada por excesso de tentativas. Entre em contato com o suporte para desbloqueio.",
          });
          toast({ title: "Conta bloqueada", description: "Muitas tentativas de login.", variant: "destructive" });
          return;
        }
        if (check.wait_seconds > 0) {
          setLoading(false);
          setLoginCooldown(check.wait_seconds);
          toast({
            title: "Aguarde",
            description: `Muitas tentativas. Aguarde ${check.wait_seconds} segundos.`,
            variant: "destructive",
          });
          return;
        }
      }
    } catch {
      // If RPC fails, allow login attempt to proceed (fail-open for availability)
    }

    // Encerrar sessão existente antes de novo login
    clearTenant();
    clearStoredRouteAccessState();
    await supabase.auth.signOut({ scope: 'local' });

    const { data, error } = await supabase.auth.signInWithPassword({ email, password });
    setLoading(false);

    if (error) {
      // Record failed attempt with device fingerprint
      let fingerprint = "";
      try {
        fingerprint = await generateDeviceFingerprint();
      } catch { /* best effort */ }
      try {
        await supabase.rpc("record_login_attempt" as any, {
          _email: email,
          _success: false,
          _ip: null,
          _user_agent: navigator.userAgent.slice(0, 200),
          _device_fingerprint: fingerprint,
        });
      } catch {
        // Best effort
      }

      // Detect "User is banned" error from Supabase Auth
      const isBanned =
        error.message?.toLowerCase().includes("user is banned") ||
        (error as any)?.code === "user_banned";

      // Detect "Email not confirmed" error
      const isEmailNotConfirmed =
        error.message?.toLowerCase().includes("email not confirmed") ||
        (error as any)?.code === "email_not_confirmed";

      if (isBanned) {
        setBlockedNotice({
          title: "Conta Suspensa",
          description:
            "Sua conta foi bloqueada pelo proprietário do sistema. Você não poderá acessar até que seu acesso seja restabelecido. Entre em contato com o suporte para mais informações.",
        contactLabel: "Entrar em contato com suporte",
        contactMessage: "Olá, minha conta foi suspensa e preciso de suporte para reativar meu acesso.",
        });
      } else if (isEmailNotConfirmed) {
        setBlockedNotice({
          title: "E-mail não confirmado",
          description:
            "Seu e-mail ainda não foi confirmado. Verifique sua caixa de entrada (e spam) ou entre em contato com o suporte para liberar seu acesso.",
        });
      } else {
        toast({ title: "Erro ao entrar", description: error.message, variant: "destructive" });
      }
      return;
    }

    if (!data.user) return;

    // Check if MFA is required
    const { data: mfaFactors } = await supabase.auth.mfa.listFactors();
    const hasVerifiedTotp = mfaFactors?.totp?.some((f) => f.status === "verified");
    if (hasVerifiedTotp) {
      // MFA required — pause login flow and show MFA step
      setPendingLoginData({ user: data.user, mode });
      setMfaRequired(true);
      return;
    }

    await finishLogin(data.user, mode);
    } catch {
      toast({ title: "Não foi possível entrar", description: "Verifique sua conexão e tente novamente.", variant: "destructive" });
    } finally {
      isLoggingInRef.current = false;
      setLoading(false);
    }
  };

  // Password, OAuth and MFA all use the same profile/role/tenant checks.
  const finishLogin = async (loginUser: AuthUser, loginMode: LoginMode) => {
    const blockAccess = async (title: string, description: string) => {
      localStorage.setItem("auth_blocked_reason", "inactive_profile");
      setBlockedNotice({ title, description });
      await signOutAndResetAccess();
      toast({ title, description, variant: "destructive" });
    };

    // Record successful login attempt with device fingerprint
    let fingerprint = "";
    try {
      fingerprint = await generateDeviceFingerprint();
    } catch { /* best effort */ }
    try {
      await supabase.rpc("record_login_attempt" as any, {
        _email: loginUser.email || email,
        _success: true,
        _ip: null,
        _user_agent: navigator.userAgent.slice(0, 200),
        _device_fingerprint: fingerprint,
      });
    } catch {
      // Best effort
    }

    // Check profile status before proceeding — block if not explicitly 'active'
    const { data: profile, error: profileError } = await supabase
      .from("profiles")
      .select("status")
      .eq("user_id", loginUser.id)
      .maybeSingle();

    if (profileError || !profile) {
      await blockAccess(
        "Conta não encontrada",
        "Perfil não localizado. Entre em contato com o suporte para liberação."
      );
      return;
    }

    // For disabled users, show blocked dialog on login page
    if (profile.status === "disabled") {
      setBlockedNotice({
        title: "Conta Suspensa",
        description:
          "Sua conta foi bloqueada pelo proprietário do sistema. Você não pode acessar até que seu acesso seja restabelecido. Entre em contato com o suporte para mais informações.",
        contactLabel: "Entrar em contato com suporte",
        contactMessage: "Olá, minha conta foi suspensa e preciso de suporte para reativar meu acesso.",
      });
      await signOutAndResetAccess();
      return;
    }

    // For pending users, show pending dialog
    if (profile.status === "pending" || profile.status === "pending_approval") {
      setBlockedNotice({
        title: "Aguardando Aprovação",
        description:
          "Sua conta ainda não foi aprovada pelo administrador. Aguarde a liberação do acesso ou entre em contato com o suporte.",
        contactLabel: "Entrar em contato com suporte",
        contactMessage: "Olá, minha conta ainda está pendente de aprovação. Poderia verificar?",
      });
      await signOutAndResetAccess();
      return;
    }

    if (profile.status !== "active") {
      await blockAccess(
        "Acesso bloqueado",
        "Sua conta está desativada ou suspensa. Entre em contato com o suporte."
      );
      return;
    }

    if (loginMode === "admin") {
      const pendingSetup = getPendingBarbershopSetup();
      const hasPendingBarbershop = !!pendingSetup && (!pendingSetup.userId || pendingSetup.userId === loginUser.id);

      const [{ data: isOwnerRole }, { data: roleData }] = await Promise.all([
        supabase.rpc("has_role", {
          _user_id: loginUser.id,
          _role: "owner" as const,
        }),
        supabase.rpc("has_role", {
          _user_id: loginUser.id,
          _role: "admin" as const,
        }),
      ]);

      if (isOwnerRole === true) {
        clearTenant();
        clearStoredRouteAccessState();
        navigate("/owner", { replace: true });
        return;
      }

      // Check if user has any barbershop links
      const { data: allLinks } = await supabase
        .from("user_barbershops")
        .select("barbershop_id")
        .eq("user_id", loginUser.id)
        .limit(1);

      // If no role AND no barbershop, user is new — open creation flow directly
      if (roleData !== true && (!allLinks || allLinks.length === 0)) {
        navigate(hasPendingBarbershop ? "/selecionar-barbearia" : "/criar-barbearia");
        return;
      }

      if (roleData !== true) {
        localStorage.setItem("auth_blocked_reason", "missing_admin_permission");
        setBlockedNotice({
          title: "Sem permissão administrativa",
          description:
            "Esta conta de barbeiro não possui acesso ao painel administrativo. Se for necessário, fale com o suporte para ajustar sua permissão.",
        });
        await signOutAndResetAccess();
        toast({
          title: "Sem permissão administrativa",
          description: "Entre com um usuário administrador ou fale com o suporte.",
          variant: "destructive",
        });
        return;
      }

      // Buscar barbearias onde é admin
      const { data: links } = await supabase
        .from("user_barbershops")
        .select("barbershop_id, role, barbershops(id, name, slug)")
        .eq("user_id", loginUser.id)
        .eq("role", "admin");

      const adminLinks = (links || []).map((l: any) => ({
        barbershop_id: l.barbershop_id,
        barbershop: l.barbershops,
      }));

      if (adminLinks.length === 1) {
        const b = adminLinks[0].barbershop;
        setTenant(b.id, b.slug, b.name);
        navigate(redirect || "/admin");
      } else if (adminLinks.length > 1) {
        const lastId = getLastBarbershopId();
        const lastLink = lastId ? adminLinks.find(l => l.barbershop_id === lastId) : null;
        if (lastLink) {
          const b = lastLink.barbershop;
          setTenant(b.id, b.slug, b.name);
          navigate(redirect || "/admin");
        } else {
          navigate("/selecionar-barbearia");
        }
      } else {
        // No barbershop linked — go to selection page to create or join
        navigate("/selecionar-barbearia");
      }
    } else {
      // Cliente: buscar vínculos
      const { data: links } = await supabase
        .from("user_barbershops")
        .select("barbershop_id, role, barbershops(id, name, slug)")
        .eq("user_id", loginUser.id)
        .eq("role", "client");

      const clientLinks = (links || []).map((l: any) => ({
        barbershop_id: l.barbershop_id,
        barbershop: l.barbershops,
      }));

      if (redirect) {
        navigate(redirect);
      } else if (clientLinks.length === 1) {
        const b = clientLinks[0].barbershop;
        setTenant(b.id, b.slug, b.name);
        navigate(`/${b.slug}`);
      } else if (clientLinks.length > 1) {
        const lastId = getLastBarbershopId();
        const lastLink = lastId ? clientLinks.find(l => l.barbershop_id === lastId) : null;
        if (lastLink) {
          const b = lastLink.barbershop;
          setTenant(b.id, b.slug, b.name);
          navigate(`/${b.slug}`);
        } else {
          navigate("/selecionar-barbearia");
        }
      } else {
        // Sem vínculo - ir para seleção/criação de barbearia
        navigate("/selecionar-barbearia");
      }
    }
  };

  const resetForm = () => {
    setEmail("");
    setPassword("");
    setShowPassword(false);
  };

  // MFA verification handler after successful code entry
  const handleMfaSuccess = async () => {
    setMfaRequired(false);
    if (!pendingLoginData) return;

    const { user: loginUser, mode: loginMode } = pendingLoginData;
    setPendingLoginData(null);
    isLoggingInRef.current = true;
    try {
      await finishLogin(loginUser, loginMode);
    } catch {
      toast({ title: "Não foi possível concluir o acesso", description: "Tente entrar novamente.", variant: "destructive" });
      await signOutAndResetAccess();
    } finally {
      isLoggingInRef.current = false;
      setLoading(false);
    }
  };

  const handleMfaCancel = async () => {
    setMfaRequired(false);
    setPendingLoginData(null);
    await supabase.auth.signOut({ scope: "local" });
  };

  const handleSocialLogin = async (provider: "google" | "apple") => {
    if (mode === "select" || loading || socialLoading || loginCooldown > 0) return;
    setSocialLoading(provider);
    try {
      // Provider configuration belongs to the connected Supabase project.
      const available = await fetchSocialProviders();
      if (!available[provider]) {
        toast({ title: "Método ainda não ativado", description: "Use e-mail e senha enquanto este acesso é configurado.", variant: "destructive" });
        return;
      }
      localStorage.setItem("last_login_mode", mode);
      sessionStorage.setItem("social_login_started_at", String(Date.now()));
      const callback = new URL("/login", window.location.origin);
      callback.searchParams.set("oauth", "return");
      callback.searchParams.set("mode", mode);
      if (redirect) callback.searchParams.set("redirect", redirect);
      const { data, error } = await supabase.auth.signInWithOAuth({
        provider,
        options: { redirectTo: callback.toString(), skipBrowserRedirect: true },
      });
      if (error || !data.url) throw error || new Error("Missing authorization URL");
      window.location.assign(data.url);
    } catch {
      sessionStorage.removeItem("social_login_started_at");
      toast({ title: "Não foi possível iniciar o acesso", description: "Tente novamente ou entre com e-mail e senha.", variant: "destructive" });
    } finally {
      setSocialLoading(null);
    }
  };

  useEffect(() => {
    if (!isOAuthReturn || authLoading || oauthHandled.current) return;
    oauthHandled.current = true;
    isLoggingInRef.current = true;
    setLoading(true);
    const completeSocialLogin = async () => {
      try {
        if (searchParams.get("error") || new URLSearchParams(window.location.hash.slice(1)).get("error")) {
          throw new Error("OAuth was cancelled or rejected");
        }
        const { data, error } = await supabase.auth.getUser();
        if (error || !data.user) throw error || new Error("Missing authenticated user");
        const startedAt = Number(sessionStorage.getItem("social_login_started_at"));
        sessionStorage.removeItem("social_login_started_at");
        const needsRegistration = sessionStorage.getItem(SOCIAL_REGISTRATION_KEY) === data.user.id || isNewSocialAccount(data.user.created_at, startedAt);
        if (needsRegistration) {
          // New social identities must fill the unchanged registration form first.
          sessionStorage.setItem(SOCIAL_REGISTRATION_KEY, data.user.id);
          navigate(`/registro?social=complete${mode === "admin" ? "&mode=barber" : ""}${redirect ? `&redirect=${encodeURIComponent(redirect)}` : ""}`, { replace: true });
          return;
        }
        const { data: assurance, error: assuranceError } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
        if (assuranceError) throw assuranceError;
        if (assurance?.nextLevel === "aal2" && assurance.currentLevel !== "aal2") {
          setPendingLoginData({ user: data.user, mode });
          setMfaRequired(true);
          return;
        }
        await finishLogin(data.user, mode);
      } catch {
        toast({ title: "Acesso não concluído", description: "O acesso foi cancelado ou não pôde ser validado. Entre novamente.", variant: "destructive" });
        await signOutAndResetAccess();
      } finally {
        isLoggingInRef.current = false;
        setLoading(false);
      }
    };
    void completeSocialLogin();
  }, [isOAuthReturn, authLoading]);

  if (mfaRequired) {
    return (
      <div className="auth-workspace min-h-[100dvh] flex items-center justify-center px-4 py-6 sm:py-10">
        <MfaVerifyStep onSuccess={handleMfaSuccess} onCancel={handleMfaCancel} />
      </div>
    );
  }

  return (
    <div className="auth-workspace min-h-[100dvh] flex items-center justify-center px-4 py-6 sm:py-10">
      <div className="w-full max-w-[420px] min-w-0">
        <Link to="/" className="block text-center text-2xl font-semibold tracking-tight text-primary mb-5 sm:mb-6">
          Barber Foundry
        </Link>

        {/* Blocked/Suspended Dialog Modal */}
        <Dialog open={!!blockedNotice} onOpenChange={(open) => { if (!open) setBlockedNotice(null); }}>
          <DialogContent className="sm:max-w-md">
            <DialogHeader className="text-center items-center space-y-4">
              <div className={`inline-flex items-center justify-center w-16 h-16 rounded-2xl ${
                blockedNotice?.title === "Conta Suspensa"
                  ? "bg-destructive/15"
                  : blockedNotice?.title === "Aguardando Aprovação"
                  ? "bg-amber-500/15"
                  : "bg-destructive/15"
              }`}>
                {blockedNotice?.title === "Conta Suspensa" ? (
                  <ShieldBan className="h-8 w-8 text-destructive" />
                ) : blockedNotice?.title === "Aguardando Aprovação" ? (
                  <Clock className="h-8 w-8 text-amber-500" />
                ) : (
                  <Shield className="h-8 w-8 text-destructive" />
                )}
              </div>
              <DialogTitle className="text-xl">{blockedNotice?.title}</DialogTitle>
              <DialogDescription className="text-sm text-muted-foreground">
                {blockedNotice?.description}
              </DialogDescription>
            </DialogHeader>

            {blockedNotice?.title === "Conta Suspensa" && (
              <div className="bg-destructive/10 border border-destructive/30 rounded-xl p-4 mt-2">
                <p className="text-xs text-muted-foreground text-center">
                  O proprietário do sistema bloqueou sua conta. Para restabelecer o acesso, entre em contato com o suporte.
                </p>
              </div>
            )}

            <div className="space-y-3 mt-4">
              <Button onClick={openSupport} className="w-full gap-2">
                <MessageCircle className="h-4 w-4" />
                {blockedNotice?.contactLabel || "Entrar em Contato com Suporte"}
              </Button>
              <Button
                variant="outline"
                className="w-full text-xs"
                onClick={() => setBlockedNotice(null)}
              >
                Fechar
              </Button>
            </div>
          </DialogContent>
        </Dialog>

        <AnimatePresence mode="wait">
          {mode === "select" ? (
            <motion.div
              key="select"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className="auth-panel bg-card border border-border rounded-2xl p-5 sm:p-6"
            >
              <h1 className="text-xl font-semibold tracking-tight text-center mb-2">Entrar</h1>
              <p className="text-sm text-muted-foreground text-center mb-5">
                Escolha como deseja acessar
              </p>

              <div className="space-y-3">
                <button
                  onClick={() => { resetForm(); setMode("client"); }}
                  className="auth-access-card w-full flex items-center gap-3 p-4 rounded-xl border border-primary/15 bg-primary/5 text-left group"
                >
                  <div className="shrink-0 flex items-center justify-center text-primary">
                    <User size={22} className="text-primary" />
                  </div>
                  <div>
                    <p className="font-semibold text-foreground">Sou Cliente</p>
                    <p className="text-xs text-muted-foreground">Agende horários e acompanhe seus agendamentos</p>
                  </div>
                  <ArrowUpRight size={16} className="ml-auto shrink-0 text-primary" aria-hidden="true" />
                </button>

                <button
                  onClick={() => { resetForm(); setMode("admin"); }}
                  className="auth-access-card w-full flex items-center gap-3 p-4 rounded-xl border border-primary/15 bg-primary/5 text-left group"
                >
                  <div className="shrink-0 flex items-center justify-center text-primary">
                    <Shield size={22} className="text-primary" />
                  </div>
                  <div>
                    <p className="font-semibold text-foreground">Sou Administrador</p>
                    <p className="text-xs text-muted-foreground">Acesse o painel de gestão da barbearia</p>
                  </div>
                  <ArrowUpRight size={16} className="ml-auto shrink-0 text-primary" aria-hidden="true" />
                </button>
              </div>

            </motion.div>
          ) : (
            <motion.div
              key={mode}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className="auth-panel bg-card border border-border rounded-2xl p-5 sm:p-6"
            >
              <button
                onClick={() => setMode("select")}
                className="flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground transition-colors mb-4"
              >
                <ChevronLeft size={16} /> Voltar
              </button>

              <div className="flex items-center gap-3 mb-4">
                <div className="shrink-0 text-primary">
                  {mode === "admin" ? <Shield size={22} /> : <User size={22} />}
                </div>
                <div>
                  <h1 className="text-lg sm:text-xl font-semibold tracking-tight">
                    {mode === "admin" ? "Painel Administrativo" : "Área do Cliente"}
                  </h1>
                  <p className="text-xs text-muted-foreground">
                    {mode === "admin" ? "Acesso restrito a administradores" : "Entre para agendar e acompanhar"}
                  </p>
                </div>
              </div>

              <SocialSignInButtons
                providers={socialProviders}
                checking={providersLoading}
                configurationError={providersError}
                busy={loading || !!socialLoading || loginCooldown > 0}
                pendingProvider={socialLoading}
                onSignIn={handleSocialLogin}
                onRetry={() => void refetchProviders()}
              />
              <div className="flex items-center gap-3 my-4" aria-hidden="true">
                <span className="h-px flex-1 bg-border" />
                <span className="text-xs text-muted-foreground">ou com e-mail e senha</span>
                <span className="h-px flex-1 bg-border" />
              </div>
              <form onSubmit={handleLogin} className="space-y-4">
                <div>
                  <Label htmlFor="email">E-mail</Label>
                  <Input
                    id="email"
                    autoComplete="email"
                    inputMode="email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="seu@email.com"
                    required
                    className="mt-1"
                  />
                </div>
                <div>
                  <Label htmlFor="password">Senha</Label>
                  <div className="relative mt-1">
                    <Input
                      id="password"
                      autoComplete="current-password"
                      type={showPassword ? "text" : "password"}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Sua senha"
                      required
                      className="pr-11"
                    />
                    <button type="button" aria-label={showPassword ? "Ocultar senha" : "Mostrar senha"} aria-pressed={showPassword} onClick={() => setShowPassword(!showPassword)} className="absolute inset-y-0 right-0 w-10 flex items-center justify-center text-muted-foreground hover:text-primary">
                      {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                    </button>
                  </div>
                </div>
                <Button
                  type="submit"
                  disabled={loading || !!socialLoading || loginCooldown > 0}
                  className="w-full h-10 bg-primary text-primary-foreground hover:bg-primary/90 rounded-lg font-semibold"
                >
                  {loading
                    ? "Entrando..."
                    : loginCooldown > 0
                    ? `Aguarde ${loginCooldown}s`
                    : "Entrar"}
                </Button>
              </form>

              <p className="text-center text-sm mt-4">
                <Link to="/esqueci-senha" className="text-muted-foreground hover:text-primary hover:underline text-xs">
                  Esqueci minha senha
                </Link>
              </p>

              <p className="text-center text-sm text-muted-foreground mt-4">
                Não tem conta?{" "}
                <Link to="/registro" className="text-primary hover:underline font-semibold">
                  Cadastre-se
                </Link>
              </p>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
};

export default LoginPage;
