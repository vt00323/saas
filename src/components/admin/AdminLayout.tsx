import { useEffect, useState } from "react";
import { useNavigate, useLocation, Outlet } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { useIsAdmin } from "@/hooks/useRole";
import { useTenantPlan } from "@/hooks/useTenantPlan";
import { useTenant } from "@/contexts/TenantContext";
import { supabase } from "@/integrations/supabase/client";
import AdminSidebar from "@/components/admin/AdminSidebar";
import BillingOverlay from "@/components/admin/BillingOverlay";
import { AlertTriangle, CreditCard, Shield, X, Clock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { differenceInDays } from "date-fns";

const ALLOWED_WHEN_BLOCKED = ["/admin/plano-bloqueado", "/admin/minha-conta"];
const BLOCKED_STATUSES = ["blocked", "canceled", "pending_approval"];
const SUPPORT_WHATSAPP = "5500000000000";

const AdminLayout = () => {
  const { user, roles, loading: authLoading, isApproved } = useAuth();
  const { isAdmin, loading: roleLoading } = useIsAdmin();
  const { loading: planLoading, isRouteAllowed } = useTenantPlan();
  const { barbershopId, barbershopName, setTenantStatus, setBillingDueDate, tenantStatus, billingDueDate, clearTenant } = useTenant();
  const navigate = useNavigate();
  const location = useLocation();
  const isImpersonating = localStorage.getItem("owner_impersonating") === "true";

  const openSupport = () => {
    window.open(
      `https://wa.me/${SUPPORT_WHATSAPP}?text=${encodeURIComponent(
        "Olá, minha conta de barbeiro não possui permissão de acesso ao painel administrativo."
      )}`,
      "_blank"
    );
  };

  useEffect(() => {
    if (!authLoading && !roleLoading) {
      if (!user) { navigate("/login?redirect=/admin"); return; }
      if (!isApproved) { navigate("/login"); return; }
      if (!isAdmin) { return; }
      // If user is a pure owner (not impersonating) and has no barbershop selected, redirect to owner panel
      if (!barbershopId) {
        const isPureOwner = roles.includes("owner") && !isImpersonating;
        if (isPureOwner) {
          navigate("/owner", { replace: true });
        } else {
          navigate("/selecionar-barbearia", { replace: true });
        }
        return;
      }
    }
  }, [user, isAdmin, isApproved, authLoading, roleLoading, barbershopId, navigate, roles, isImpersonating]);

  const [trialEndsAt, setTrialEndsAt] = useState<string | null>(null);

  // Fetch tenant status, billing_due_date, and trial info — poll every 10s
  useEffect(() => {
    if (!barbershopId) return;
    let mounted = true;

    const fetchStatus = async () => {
      const { data } = await supabase
        .from("barbershops")
        .select("status, billing_due_date, trial_ends_at")
        .eq("id", barbershopId)
        .single();
      if (data && mounted) {
        // Client-side trial expiration detection (in case cron hasn't run yet)
        const isTrialExpired =
          data.status === "trial" &&
          data.trial_ends_at &&
          new Date(data.trial_ends_at) < new Date();

        setTenantStatus(isTrialExpired ? "blocked" : (data.status || null));
        setBillingDueDate(data.billing_due_date || null);
        setTrialEndsAt(data.trial_ends_at || null);
      }
    };

    fetchStatus();
    const interval = window.setInterval(fetchStatus, 10_000);

    return () => {
      mounted = false;
      window.clearInterval(interval);
    };
  }, [barbershopId]);

  // Block access if tenant is blocked/canceled
  useEffect(() => {
    if (!tenantStatus) return;
    if (BLOCKED_STATUSES.includes(tenantStatus) && !ALLOWED_WHEN_BLOCKED.includes(location.pathname)) {
      const reason = tenantStatus === "pending_approval" ? "pending_approval" : "billing";
      navigate(`/admin/plano-bloqueado?reason=${reason}`, { replace: true });
    }
  }, [tenantStatus, location.pathname, navigate]);

  // Feature gating route check
  useEffect(() => {
    if (!planLoading && !authLoading && !roleLoading && isAdmin && barbershopId) {
      if (!isRouteAllowed(location.pathname)) {
        navigate("/admin/plano-bloqueado", { replace: true });
      }
    }
  }, [location.pathname, planLoading, authLoading, roleLoading, isAdmin, barbershopId, isRouteAllowed]);

  if (authLoading || roleLoading || planLoading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <p className="text-muted-foreground">Carregando...</p>
      </div>
    );
  }

  if (!isAdmin) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center px-6">
        <div className="w-full max-w-md rounded-2xl border border-border bg-card p-8 text-center space-y-5">
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-destructive/15 mx-auto">
            <Shield className="h-8 w-8 text-destructive" />
          </div>

          <div>
            <h1 className="text-2xl font-bold text-foreground">Acesso não permitido</h1>
            <p className="text-sm text-muted-foreground mt-2">
              Seu usuário de barbeiro não possui permissão para acessar o painel administrativo.
              Se precisar desse acesso, fale com o suporte.
            </p>
          </div>

          <div className="space-y-3">
            <Button variant="outline" className="w-full" onClick={openSupport}>
              Entrar em contato com suporte (opcional)
            </Button>
            <Button className="w-full" onClick={() => navigate("/")}>
              Voltar para o início
            </Button>
          </div>
        </div>
      </div>
    );
  }

  if (!barbershopId) return null;

  const daysOverdue = billingDueDate
    ? differenceInDays(new Date(), new Date(billingDueDate))
    : 0;

  const trialDaysLeft = trialEndsAt && tenantStatus === "trial"
    ? Math.max(0, differenceInDays(new Date(trialEndsAt), new Date()))
    : null;

  const exitImpersonation = () => {
    localStorage.removeItem("owner_impersonating");
    clearTenant();
    navigate("/owner");
  };

  return (
    <div className="admin-workspace min-h-screen bg-background flex">
      <AdminSidebar />
      <main className="flex-1 min-w-0 min-h-screen">
        {/* Impersonation banner */}
        {isImpersonating && (
          <div className="sticky top-0 z-30 bg-primary/15 border-b border-primary/30 px-3 py-2 pl-[4.25rem] md:px-4 md:pl-4">
            <div className="max-w-6xl mx-auto flex items-center justify-between gap-2 flex-nowrap">
              <div className="flex min-w-0 flex-1 items-center gap-2 text-primary">
                <Shield size={16} className="shrink-0" />
                <span className="text-xs sm:text-sm font-medium truncate">
                  Modo Suporte — {barbershopName || "Barbearia"}
                </span>
              </div>
              <Button size="sm" variant="outline" className="border-primary/50 text-primary hover:bg-primary/10 gap-1 h-7 px-2 text-[11px] sm:text-xs shrink-0" onClick={exitImpersonation}>
                <X size={12} /> Sair
              </Button>
            </div>
          </div>
        )}
        {/* Trial banner */}
        {tenantStatus === "trial" && trialDaysLeft !== null && (
          <div className={`border-b px-4 py-3 ${trialDaysLeft <= 3 ? "bg-destructive/10 border-destructive/30" : "bg-blue-500/10 border-blue-500/30"}`}>
            <div className="max-w-6xl mx-auto flex items-center justify-between gap-3 flex-wrap">
              <div className={`flex items-center gap-2 ${trialDaysLeft <= 3 ? "text-destructive" : "text-blue-600 dark:text-blue-400"}`}>
                <Clock size={18} />
                <span className="text-sm font-medium">
                  {trialDaysLeft === 0
                    ? "Seu período de teste expira hoje! Assine para continuar usando."
                    : `${trialDaysLeft} dia${trialDaysLeft > 1 ? "s" : ""} restante${trialDaysLeft > 1 ? "s" : ""} no período de teste.`}
                </span>
              </div>
            </div>
          </div>
        )}
        {/* Past due banner */}
        {tenantStatus === "past_due" && (
          <div className="bg-yellow-500/15 border-b border-yellow-500/30 px-4 py-3">
            <div className="max-w-6xl mx-auto flex items-center justify-between gap-3 flex-wrap">
              <div className="flex items-center gap-2 text-yellow-700 dark:text-yellow-400">
                <AlertTriangle size={18} />
                <span className="text-sm font-medium">
                  Sua assinatura está em atraso{daysOverdue > 0 ? ` há ${daysOverdue} dia${daysOverdue > 1 ? "s" : ""}` : ""}. Regularize para evitar suspensão.
                </span>
              </div>
              <Button
                size="sm"
                variant="outline"
                className="border-yellow-500/50 text-yellow-700 dark:text-yellow-400 hover:bg-yellow-500/10 gap-1"
                onClick={() => window.open("https://wa.me/5500000000000?text=Olá, preciso regularizar minha assinatura.", "_blank")}
              >
                <CreditCard size={14} />
                Pagar
              </Button>
            </div>
          </div>
        )}
        <div className={`admin-content p-3 ${isImpersonating ? "pt-6 sm:pt-6" : "pt-[4.5rem] sm:pt-20"} md:pt-6 lg:p-8 max-w-7xl mx-auto`}>
          <Outlet />
        </div>
        <BillingOverlay />
      </main>
    </div>
  );
};

export default AdminLayout;
