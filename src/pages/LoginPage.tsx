import { useState, useEffect, useRef } from "react";
import { useNavigate, Link, useSearchParams } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { Shield, ShieldBan, User, ChevronLeft, MessageCircle, Clock } from "lucide-react";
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
  const [mode, setMode] = useState<LoginMode>("select");
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const redirect = searchParams.get("redirect");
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
    if (blockedNotice || localStorage.getItem("auth_blocked_reason")) return;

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
  }, [user, isAdmin, isApproved, authLoading, navigate, redirect, blockedNotice, clearTenant]);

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

    const blockAccess = async (title: string, description: string) => {
      localStorage.setItem("auth_blocked_reason", "inactive_profile");
      setBlockedNotice({ title, description });
      await signOutAndResetAccess();
      toast({ title, description, variant: "destructive" });
    };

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

    // Record successful login attempt with device fingerprint
    let fingerprint = "";
    try {
      fingerprint = await generateDeviceFingerprint();
    } catch { /* best effort */ }
    try {
      await supabase.rpc("record_login_attempt" as any, {
        _email: email,
        _success: true,
        _ip: null,
        _user_agent: navigator.userAgent.slice(0, 200),
        _device_fingerprint: fingerprint,
      });
    } catch {
      // Best effort
    }

    // Check profile status before proceeding — block if not explicitly 'active'
    const { data: profile } = await supabase
      .from("profiles")
      .select("status")
      .eq("user_id", data.user.id)
      .maybeSingle();

    if (!profile) {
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

    if (mode === "admin") {
      const pendingSetup = getPendingBarbershopSetup();
      const hasPendingBarbershop = !!pendingSetup && (!pendingSetup.userId || pendingSetup.userId === data.user.id);

      const [{ data: isOwnerRole }, { data: roleData }] = await Promise.all([
        supabase.rpc("has_role", {
          _user_id: data.user.id,
          _role: "owner" as const,
        }),
        supabase.rpc("has_role", {
          _user_id: data.user.id,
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
        .eq("user_id", data.user.id)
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
        .eq("user_id", data.user.id)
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
        .eq("user_id", data.user.id)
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
    } finally {
      isLoggingInRef.current = false;
    }
  };

  const resetForm = () => {
    setEmail("");
    setPassword("");
  };

  // MFA verification handler after successful code entry
  const handleMfaSuccess = async () => {
    setMfaRequired(false);
    if (!pendingLoginData) return;

    // Record successful login with fingerprint after MFA
    let fingerprint = "";
    try {
      fingerprint = await generateDeviceFingerprint();
    } catch { /* best effort */ }
    try {
      await supabase.rpc("record_login_attempt" as any, {
        _email: email,
        _success: true,
        _ip: null,
        _user_agent: navigator.userAgent.slice(0, 200),
        _device_fingerprint: fingerprint,
      });
    } catch { /* best effort */ }

    // Continue the login flow from where it paused
    const loginMode = pendingLoginData.mode;
    const loginUser = pendingLoginData.user;
    setPendingLoginData(null);

    // Re-check profile status
    const { data: profile } = await supabase
      .from("profiles")
      .select("status")
      .eq("user_id", loginUser.id)
      .maybeSingle();

    if (!profile) {
      await signOutAndResetAccess();
      return;
    }
    if (profile.status === "disabled") {
      setBlockedNotice({
        title: "Conta Suspensa",
        description: "Sua conta foi bloqueada pelo proprietário do sistema. Entre em contato com o suporte.",
        contactLabel: "Entrar em contato com suporte",
        contactMessage: "Olá, minha conta foi suspensa e preciso de suporte para reativar meu acesso.",
      });
      await signOutAndResetAccess();
      return;
    }
    if (profile.status === "pending" || profile.status === "pending_approval") {
      setBlockedNotice({
        title: "Aguardando Aprovação",
        description: "Sua conta ainda não foi aprovada. Aguarde ou entre em contato com o suporte.",
        contactLabel: "Entrar em contato com suporte",
        contactMessage: "Olá, minha conta ainda está pendente de aprovação. Poderia verificar?",
      });
      await signOutAndResetAccess();
      return;
    }
    if (profile.status !== "active") {
      localStorage.setItem("auth_blocked_reason", "inactive_profile");
      await signOutAndResetAccess();
      return;
    }

    if (loginMode === "admin") {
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

      if (isOwnerRole) {
        clearTenant();
        clearStoredRouteAccessState();
        navigate("/owner", { replace: true });
      } else if (roleData) {
        navigate(redirect || "/admin");
      } else {
        navigate("/selecionar-barbearia");
      }
    } else {
      navigate(redirect || "/");
    }
  };

  const handleMfaCancel = async () => {
    setMfaRequired(false);
    setPendingLoginData(null);
    await supabase.auth.signOut({ scope: "local" });
  };

  if (mfaRequired) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center px-6">
        <MfaVerifyStep onSuccess={handleMfaSuccess} onCancel={handleMfaCancel} />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background flex items-center justify-center px-6">
      <div className="w-full max-w-md">
        <Link to="/" className="block text-center text-3xl font-extrabold text-gradient-gold mb-8">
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
              className="bg-card border border-border rounded-2xl p-8"
            >
              <h1 className="text-2xl font-bold text-center mb-2">Entrar</h1>
              <p className="text-sm text-muted-foreground text-center mb-8">
                Escolha como deseja acessar
              </p>

              <div className="space-y-4">
                <button
                  onClick={() => { resetForm(); setMode("client"); }}
                  className="w-full flex items-center gap-4 p-5 rounded-xl border border-border bg-card hover:border-primary/50 hover:bg-primary/5 transition-all text-left group"
                >
                  <div className="w-12 h-12 shrink-0 rounded-full bg-primary/10 flex items-center justify-center group-hover:bg-primary/20 transition-colors">
                    <User size={22} className="text-primary" />
                  </div>
                  <div>
                    <p className="font-semibold text-foreground">Sou Cliente</p>
                    <p className="text-xs text-muted-foreground">Agende horários e acompanhe seus agendamentos</p>
                  </div>
                </button>

                <button
                  onClick={() => { resetForm(); setMode("admin"); }}
                  className="w-full flex items-center gap-4 p-5 rounded-xl border border-border bg-card hover:border-amber-500/50 hover:bg-amber-500/5 transition-all text-left group"
                >
                  <div className="w-12 h-12 shrink-0 rounded-full bg-amber-500/10 flex items-center justify-center group-hover:bg-amber-500/20 transition-colors">
                    <Shield size={22} className="text-amber-500" />
                  </div>
                  <div>
                    <p className="font-semibold text-foreground">Sou Administrador</p>
                    <p className="text-xs text-muted-foreground">Acesse o painel de gestão da barbearia</p>
                  </div>
                </button>
              </div>

            </motion.div>
          ) : (
            <motion.div
              key={mode}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className="bg-card border border-border rounded-2xl p-8"
            >
              <button
                onClick={() => setMode("select")}
                className="flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground transition-colors mb-4"
              >
                <ChevronLeft size={16} /> Voltar
              </button>

              <div className="flex items-center gap-3 mb-6">
                <div className={`w-10 h-10 rounded-full flex items-center justify-center ${
                  mode === "admin" ? "bg-amber-500/10" : "bg-primary/10"
                }`}>
                  {mode === "admin" ? (
                    <Shield size={20} className="text-amber-500" />
                  ) : (
                    <User size={20} className="text-primary" />
                  )}
                </div>
                <div>
                  <h1 className="text-xl font-bold">
                    {mode === "admin" ? "Painel Administrativo" : "Área do Cliente"}
                  </h1>
                  <p className="text-xs text-muted-foreground">
                    {mode === "admin" ? "Acesso restrito a administradores" : "Entre para agendar e acompanhar"}
                  </p>
                </div>
              </div>

              <form onSubmit={handleLogin} className="space-y-4">
                <div>
                  <Label htmlFor="email">E-mail</Label>
                  <Input
                    id="email"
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
                  <Input
                    id="password"
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    required
                    className="mt-1"
                  />
                </div>
                <Button
                  type="submit"
                  disabled={loading || loginCooldown > 0}
                  className={`w-full text-primary-foreground hover:opacity-90 ${
                    mode === "admin" ? "bg-amber-500 hover:bg-amber-600" : "bg-gradient-gold"
                  }`}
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
