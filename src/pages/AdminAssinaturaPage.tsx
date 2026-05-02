import { useState, useEffect, useCallback } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useTenant } from "@/contexts/TenantContext";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/hooks/use-toast";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Progress } from "@/components/ui/progress";
import {
  CheckCircle, Clock, AlertTriangle, QrCode, Copy, CreditCard,
  Calendar, Shield, RefreshCw, XCircle, Lock, ArrowUp, ArrowDown, X,
  Sparkles, Crown, Zap,
} from "lucide-react";
import { format, differenceInDays } from "date-fns";

type Subscription = {
  plan_name: string;
  plan_id: string | null;
  status: string;
  amount: number;
  next_billing_at: string | null;
  current_period_start: string | null;
  current_period_end: string | null;
  retry_count: number;
  max_retries: number;
  scheduled_plan_id: string | null;
  scheduled_plan_name: string | null;
};

type Invoice = {
  id: string;
  amount: number;
  status: string;
  due_date: string | null;
  paid_at: string | null;
  created_at: string;
  payment_id: string | null;
  pix_qr_code: string | null;
  pix_qr_code_text: string | null;
  payment_method: string | null;
};

type Plan = {
  id: string;
  name: string;
  price: number;
  limits: Record<string, unknown>;
  recommended: boolean;
};

const PLAN_ICONS: Record<string, typeof Zap> = {
  "Básico": Zap,
  "Pro": Sparkles,
  "Premium": Crown,
};

const AdminAssinaturaPage = () => {
  const { barbershopId, tenantStatus } = useTenant();
  const { isAdmin, roles } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [generatingPix, setGeneratingPix] = useState(false);
  const [pixData, setPixData] = useState<{
    payment_id: string;
    pix_qr_code: string | null;
    pix_qr_code_text: string | null;
    amount: number;
    expiration?: string;
  } | null>(null);
  const [countdown, setCountdown] = useState(0);
  const [polling, setPolling] = useState(false);
  const [changingPlan, setChangingPlan] = useState(false);

  const canAccessBilling = isAdmin || roles.includes("owner");

  const { data: subscription, isLoading: loadingSub } = useQuery({
    queryKey: ["admin-subscription", barbershopId],
    queryFn: async () => {
      if (!barbershopId) return null;
      const { data } = await supabase
        .from("billing_subscriptions")
        .select("plan_name, plan_id, status, amount, next_billing_at, current_period_start, current_period_end, retry_count, max_retries, scheduled_plan_id, scheduled_plan_name")
        .eq("barbershop_id", barbershopId)
        .maybeSingle();
      return data as Subscription | null;
    },
    enabled: !!barbershopId && canAccessBilling,
  });

  const { data: invoices, isLoading: loadingInv } = useQuery({
    queryKey: ["admin-invoices", barbershopId],
    queryFn: async () => {
      if (!barbershopId) return [];
      const { data } = await supabase
        .from("billing_invoices")
        .select("id, amount, status, due_date, paid_at, created_at, payment_id, pix_qr_code, pix_qr_code_text, payment_method")
        .eq("barbershop_id", barbershopId)
        .order("created_at", { ascending: false })
        .limit(20);
      return (data || []) as Invoice[];
    },
    enabled: !!barbershopId && canAccessBilling,
  });

  const { data: barbershop } = useQuery({
    queryKey: ["admin-barbershop-billing", barbershopId],
    queryFn: async () => {
      if (!barbershopId) return null;
      const { data } = await supabase
        .from("barbershops")
        .select("name, status, billing_due_date, trial_ends_at, plan, plan_id")
        .eq("id", barbershopId)
        .maybeSingle();
      return data;
    },
    enabled: !!barbershopId && canAccessBilling,
  });

  const { data: plans } = useQuery({
    queryKey: ["available-plans"],
    queryFn: async () => {
      const { data } = await supabase
        .from("plans")
        .select("id, name, price, limits, recommended")
        .eq("is_active", true)
        .order("price", { ascending: true });
      return (data || []) as Plan[];
    },
    enabled: canAccessBilling,
  });

  const pendingInvoice = invoices?.find(
    (i) => i.status === "pending" || i.status === "awaiting_payment" || i.status === "overdue"
  );

  // Countdown timer for PIX
  useEffect(() => {
    if (!pixData?.expiration) return;
    const expiry = new Date(pixData.expiration).getTime();
    const interval = setInterval(() => {
      const remaining = Math.max(0, Math.floor((expiry - Date.now()) / 1000));
      setCountdown(remaining);
      if (remaining <= 0) {
        setPixData(null);
        clearInterval(interval);
      }
    }, 1000);
    return () => clearInterval(interval);
  }, [pixData?.expiration]);

  // Poll for payment status
  const checkPaymentStatus = useCallback(async () => {
    if (!pixData?.payment_id || !barbershopId) return;
    try {
      const { data, error } = await supabase.functions.invoke("saas-payment", {
        body: {
          action: "check_payment",
          payment_id: pixData.payment_id,
          barbershop_id: barbershopId,
        },
      });
      if (!error && data?.paid) {
        setPixData(null);
        setPolling(false);
        toast({ title: "Pagamento confirmado!", description: "Sua assinatura foi ativada." });
        queryClient.invalidateQueries({ queryKey: ["admin-subscription"] });
        queryClient.invalidateQueries({ queryKey: ["admin-invoices"] });
        queryClient.invalidateQueries({ queryKey: ["admin-barbershop-billing"] });
      }
    } catch { /* silent */ }
  }, [pixData?.payment_id, barbershopId, queryClient, toast]);

  useEffect(() => {
    if (!polling || !pixData?.payment_id) return;
    const interval = setInterval(checkPaymentStatus, 12000);
    return () => clearInterval(interval);
  }, [polling, pixData?.payment_id, checkPaymentStatus]);

  const generatePix = async () => {
    if (!pendingInvoice || !barbershopId) return;
    setGeneratingPix(true);
    try {
      const { data, error } = await supabase.functions.invoke("saas-payment", {
        body: {
          action: "generate_billing_pix",
          invoice_id: pendingInvoice.id,
          barbershop_id: barbershopId,
        },
      });
      if (error) throw new Error(error.message);
      if (data?.paid) {
        toast({ title: "Pagamento já confirmado!" });
        queryClient.invalidateQueries({ queryKey: ["admin-subscription"] });
        queryClient.invalidateQueries({ queryKey: ["admin-invoices"] });
        return;
      }
      setPixData({
        payment_id: data.payment_id,
        pix_qr_code: data.pix_qr_code,
        pix_qr_code_text: data.pix_qr_code_text,
        amount: data.amount,
        expiration: data.expiration,
      });
      setPolling(true);
    } catch (err: any) {
      toast({ title: "Erro ao gerar PIX", description: err.message, variant: "destructive" });
    } finally {
      setGeneratingPix(false);
    }
  };

  const copyPixCode = () => {
    if (pixData?.pix_qr_code_text) {
      navigator.clipboard.writeText(pixData.pix_qr_code_text);
      toast({ title: "Código PIX copiado!" });
    }
  };

  const handleUpgrade = async (plan: Plan) => {
    if (!barbershopId || changingPlan) return;
    setChangingPlan(true);
    try {
      const { data, error } = await supabase.functions.invoke("saas-payment", {
        body: {
          action: "upgrade_plan",
          barbershop_id: barbershopId,
          new_plan_id: plan.id,
        },
      });
      if (error) throw new Error(error.message);
      if (data?.error) throw new Error(data.error);

      toast({
        title: isTrial ? `Assinatura de plano ${plan.name}` : `Upgrade para ${plan.name} realizado!`,
        description: data.proration_amount > 1
          ? `Uma fatura de R$ ${data.proration_amount.toFixed(2)} foi gerada. Realize o pagamento abaixo para ativar o plano.`
          : "Seu plano foi atualizado com sucesso.",
      });
      queryClient.invalidateQueries({ queryKey: ["admin-subscription"] });
      queryClient.invalidateQueries({ queryKey: ["admin-invoices"] });
      queryClient.invalidateQueries({ queryKey: ["admin-barbershop-billing"] });
    } catch (err: any) {
      toast({ title: "Erro no upgrade", description: err.message, variant: "destructive" });
    } finally {
      setChangingPlan(false);
    }
  };

  const handleDowngrade = async (plan: Plan) => {
    if (!barbershopId || changingPlan) return;
    setChangingPlan(true);
    try {
      const { data, error } = await supabase.functions.invoke("saas-payment", {
        body: {
          action: "schedule_downgrade",
          barbershop_id: barbershopId,
          new_plan_id: plan.id,
        },
      });
      if (error) throw new Error(error.message);
      if (data?.error) throw new Error(data.error);

      if (data?.needs_payment) {
        toast({
          title: "Taxa de alteração",
          description: data.error || `Uma taxa de R$ ${data.amount.toFixed(2)} é necessária para realizar o downgrade.`,
          variant: "default",
        });
        queryClient.invalidateQueries({ queryKey: ["admin-invoices"] });
        return;
      }

      toast({
        title: `Downgrade para ${plan.name} agendado`,
        description: "A mudança será aplicada no próximo ciclo de cobrança.",
      });
      queryClient.invalidateQueries({ queryKey: ["admin-subscription"] });
    } catch (err: any) {
      toast({ title: "Erro no downgrade", description: err.message, variant: "destructive" });
    } finally {
      setChangingPlan(false);
    }
  };

  const handleCancelDowngrade = async () => {
    if (!barbershopId || changingPlan) return;
    setChangingPlan(true);
    try {
      const { data, error } = await supabase.functions.invoke("saas-payment", {
        body: {
          action: "cancel_downgrade",
          barbershop_id: barbershopId,
        },
      });
      if (error) throw new Error(error.message);
      if (data?.error) throw new Error(data.error);

      toast({ title: "Downgrade cancelado" });
      queryClient.invalidateQueries({ queryKey: ["admin-subscription"] });
    } catch (err: any) {
      toast({ title: "Erro", description: err.message, variant: "destructive" });
    } finally {
      setChangingPlan(false);
    }
  };

  if (!canAccessBilling) {
    return (
      <div className="flex flex-col items-center justify-center py-20 space-y-4">
        <div className="p-4 rounded-full bg-destructive/10">
          <Lock size={32} className="text-destructive" />
        </div>
        <h2 className="text-xl font-bold">Acesso Restrito</h2>
        <p className="text-muted-foreground text-center max-w-md">
          Apenas o administrador da barbearia pode acessar a área de assinatura e cobrança.
        </p>
      </div>
    );
  }

  const isLoading = loadingSub || loadingInv;
  const isTrial = barbershop?.status === "trial";
  const isBlocked = tenantStatus === "blocked" || tenantStatus === "canceled";
  const isActive = subscription?.status === "active" || barbershop?.status === "active";
  const trialEndsAt = barbershop?.trial_ends_at ? new Date(barbershop.trial_ends_at) : null;
  const trialDaysLeft = trialEndsAt ? differenceInDays(trialEndsAt, new Date()) : null;

  const statusColor = isBlocked
    ? "bg-destructive/10 text-destructive border-destructive/30"
    : isTrial
    ? "bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/30"
    : isActive
    ? "bg-green-500/10 text-green-600 dark:text-green-400 border-green-500/30"
    : "bg-muted text-muted-foreground border-border";

  const statusLabel = isBlocked
    ? "Bloqueado"
    : isTrial
    ? "Período de Teste"
    : isActive
    ? "Ativo"
    : "Pendente";

  const StatusIcon = isBlocked ? XCircle : isTrial ? Clock : isActive ? CheckCircle : AlertTriangle;

  const minutes = Math.floor(countdown / 60);
  const seconds = countdown % 60;

  const currentAmount = Number(subscription?.amount || (plans?.find(p => p.id === barbershop?.plan_id || p.name === barbershop?.plan)?.price) || 0);

  if (isLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-8 w-64" />
        <Skeleton className="h-40" />
        <Skeleton className="h-64" />
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-3xl mx-auto">
      {/* Header */}
      <div className="flex items-center gap-3">
        <Shield size={24} className="text-primary" />
        <h1 className="text-2xl font-bold">Minha Assinatura</h1>
      </div>

      {/* Status Card */}
      <Card className={`border ${statusColor}`}>
        <CardContent className="p-6">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className={`p-3 rounded-xl ${statusColor}`}>
                <StatusIcon size={28} />
              </div>
              <div>
                <h2 className="text-xl font-bold">{statusLabel}</h2>
                <p className="text-sm text-muted-foreground">
                  Plano {subscription?.plan_name || barbershop?.plan || "Básico"}
                </p>
                {subscription?.amount ? (
                  <p className="text-lg font-semibold mt-1">
                    R$ {Number(subscription.amount).toFixed(2)}/mês
                  </p>
                ) : null}
              </div>
            </div>
            <div className="text-right space-y-1">
              {isTrial && trialDaysLeft !== null && (
                <Badge variant="outline" className="text-amber-600 border-amber-500/50">
                  {trialDaysLeft > 0 ? `${trialDaysLeft} dias restantes` : "Trial expirado"}
                </Badge>
              )}
              {subscription?.next_billing_at && (
                <p className="text-xs text-muted-foreground flex items-center gap-1 justify-end">
                  <Calendar size={12} />
                  Próxima cobrança: {format(new Date(subscription.next_billing_at), "dd/MM/yyyy")}
                </p>
              )}
              {barbershop?.billing_due_date && (
                <p className="text-xs text-muted-foreground flex items-center gap-1 justify-end">
                  <Calendar size={12} />
                  Vencimento: {format(new Date(barbershop.billing_due_date + "T12:00:00"), "dd/MM/yyyy")}
                </p>
              )}
            </div>
          </div>

          {/* Scheduled downgrade notice */}
          {subscription?.scheduled_plan_name && (
            <div className="mt-4 flex items-center justify-between bg-amber-500/10 rounded-lg p-3 border border-amber-500/20">
              <div className="flex items-center gap-2 text-sm text-amber-600 dark:text-amber-400">
                <ArrowDown size={14} />
                <span>Downgrade para <strong>{subscription.scheduled_plan_name}</strong> agendado para o próximo ciclo</span>
              </div>
              <Button variant="ghost" size="sm" onClick={handleCancelDowngrade} disabled={changingPlan}>
                <X size={14} className="mr-1" /> Cancelar
              </Button>
            </div>
          )}

          {/* Retry progress */}
          {subscription && subscription.retry_count > 0 && (
            <div className="mt-4 space-y-2 bg-muted/50 rounded-lg p-3">
              <div className="flex items-center justify-between text-xs">
                <span className="flex items-center gap-1.5 text-muted-foreground">
                  <RefreshCw size={12} />
                  Tentativa {subscription.retry_count} de {subscription.max_retries}
                </span>
                {subscription.retry_count >= subscription.max_retries - 1 && (
                  <Badge variant="destructive" className="text-[10px]">Última tentativa</Badge>
                )}
              </div>
              <Progress
                value={(subscription.retry_count / subscription.max_retries) * 100}
                className="h-1.5"
              />
            </div>
          )}
        </CardContent>
      </Card>

      {/* Blocked warning */}
      {isBlocked && (
        <Card className="border-destructive bg-destructive/5">
          <CardContent className="p-5 flex items-start gap-3">
            <AlertTriangle className="text-destructive shrink-0 mt-0.5" size={20} />
            <div>
              <h3 className="font-semibold text-destructive">Acesso Suspenso</h3>
              <p className="text-sm text-muted-foreground mt-1">
                Sua assinatura está bloqueada por falta de pagamento.
                Regularize abaixo para restaurar o acesso.
              </p>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Plans Section */}
      {plans && plans.length > 1 && (
        <Card>
          <CardHeader>
            <div className="flex flex-col gap-1">
              <CardTitle className="text-lg flex items-center gap-2">
                <Sparkles size={20} />
                Planos Disponíveis
              </CardTitle>
              {isTrial && (
                <p className="text-sm text-amber-600 dark:text-amber-400 flex items-center gap-1.5 font-medium mt-1">
                  <AlertTriangle size={14} />
                  Escolha um plano para ativar sua conta. O pagamento será solicitado após a seleção.
                </p>
              )}
              {pendingInvoice && (
                <p className="text-sm text-destructive flex items-center gap-1.5 font-medium mt-1">
                  <AlertTriangle size={14} />
                  Você possui uma fatura pendente. Regularize-a abaixo para poder trocar de plano.
                </p>
              )}
            </div>
          </CardHeader>
          <CardContent>
            <div className="grid gap-4 sm:grid-cols-3">
              {plans.map((plan) => {
                const isCurrent = subscription?.plan_id === plan.id;
                const isMaxPlan = plans.every(p => Number(p.price) <= Number(plan.price));
                const isUpgrade = Number(plan.price) > currentAmount;
                const isDowngrade = Number(plan.price) < currentAmount;
                const isScheduled = subscription?.scheduled_plan_id === plan.id;
                const PlanIcon = PLAN_ICONS[plan.name] || Zap;

                return (
                  <div
                    key={plan.id}
                    className={`relative rounded-xl border-2 p-4 transition-all ${
                      isCurrent
                        ? "border-primary bg-primary/5"
                        : plan.recommended
                        ? "border-primary/40 bg-primary/5"
                        : "border-border hover:border-primary/30"
                    }`}
                  >
                    {plan.recommended && !isCurrent && (
                      <Badge className="absolute -top-2.5 left-1/2 -translate-x-1/2 text-[10px] bg-primary text-primary-foreground">
                        Recomendado
                      </Badge>
                    )}
                    {isCurrent && (
                      <Badge className="absolute -top-2.5 left-1/2 -translate-x-1/2 text-[10px] bg-green-600 text-white">
                        Atual
                      </Badge>
                    )}

                    <div className="text-center space-y-3 pt-2">
                      <PlanIcon size={28} className={isCurrent ? "text-primary mx-auto" : "text-muted-foreground mx-auto"} />
                      <h3 className="font-bold text-lg">{plan.name}</h3>
                      <p className="text-2xl font-bold">
                        R$ {Number(plan.price).toFixed(2)}
                        <span className="text-sm text-muted-foreground font-normal">/mês</span>
                      </p>

                      {/* Features from limits */}
                      {plan.limits && typeof plan.limits === "object" && (
                        <ul className="text-xs text-muted-foreground space-y-1 text-left">
                          {Object.entries(plan.limits as Record<string, unknown>).slice(0, 4).map(([key, val]) => (
                            <li key={key} className="flex items-center gap-1.5">
                              <CheckCircle size={10} className="text-green-500 shrink-0" />
                              <span className="truncate">{key}: {String(val)}</span>
                            </li>
                          ))}
                        </ul>
                      )}

                      {/* Action button */}
                      <div className="pt-2">
                        {isCurrent ? (
                          <Button variant="outline" size="sm" disabled className="w-full text-xs font-bold gap-1">
                            <CheckCircle size={12} className="text-green-500" />
                            {isMaxPlan ? "Plano Máximo" : "Plano Atual"}
                          </Button>
                        ) : isScheduled ? (
                          <Button variant="outline" size="sm" disabled className="w-full text-xs">
                            Agendado
                          </Button>
                        ) : isUpgrade ? (
                          <Button
                            size="sm"
                            className="w-full text-xs gap-1"
                            onClick={() => handleUpgrade(plan)}
                            disabled={changingPlan || !!pendingInvoice}
                          >
                            {changingPlan ? <RefreshCw size={12} className="animate-spin" /> : <ArrowUp size={12} />}
                            Alterar Plano
                          </Button>
                        ) : isDowngrade ? (
                          <Button
                            variant="outline"
                            size="sm"
                            className="w-full text-xs gap-1"
                            onClick={() => handleDowngrade(plan)}
                            disabled={changingPlan || !!pendingInvoice}
                          >
                            {changingPlan ? <RefreshCw size={12} className="animate-spin" /> : <ArrowDown size={12} />}
                            Downgrade
                          </Button>
                        ) : null}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Pay Now Section */}
      {pendingInvoice && !pixData && (
        <Card className="border-primary/30">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-lg">
              <QrCode size={20} className="text-primary" />
              Fatura Pendente
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-muted-foreground">Valor</span>
              <span className="text-2xl font-bold">R$ {Number(pendingInvoice.amount).toFixed(2)}</span>
            </div>
            {pendingInvoice.due_date && (
              <div className="flex items-center justify-between text-sm">
                <span className="text-muted-foreground">Vencimento</span>
                <span>{format(new Date(pendingInvoice.due_date + "T12:00:00"), "dd/MM/yyyy")}</span>
              </div>
            )}
            <Button
              className="w-full gap-2"
              size="lg"
              onClick={generatePix}
              disabled={generatingPix}
            >
              {generatingPix ? (
                <RefreshCw size={18} className="animate-spin" />
              ) : (
                <QrCode size={18} />
              )}
              {generatingPix ? "Gerando PIX..." : "Pagar com PIX"}
            </Button>
          </CardContent>
        </Card>
      )}

      {/* PIX Payment Display */}
      {pixData && (
        <Card className="border-primary/30">
          <CardContent className="p-6 space-y-5 text-center">
            <div className="flex items-center justify-center gap-2 text-amber-600 dark:text-amber-400">
              <Clock size={20} />
              <span className="font-mono font-bold text-lg">
                {String(minutes).padStart(2, "0")}:{String(seconds).padStart(2, "0")}
              </span>
            </div>

            <p className="text-2xl font-bold">R$ {Number(pixData.amount).toFixed(2)}</p>

            {pixData.pix_qr_code && (
              <div className="flex justify-center">
                <img
                  src={`data:image/png;base64,${pixData.pix_qr_code}`}
                  alt="QR Code PIX"
                  className="w-56 h-56 rounded-xl border border-border"
                />
              </div>
            )}

            {pixData.pix_qr_code_text && (
              <div className="space-y-2">
                <p className="text-sm text-muted-foreground">Código PIX (Copia e Cola):</p>
                <div className="flex items-center gap-2 bg-muted rounded-lg p-3">
                  <code className="flex-1 text-xs break-all text-foreground">
                    {pixData.pix_qr_code_text}
                  </code>
                  <Button variant="outline" size="sm" onClick={copyPixCode}>
                    <Copy size={14} />
                  </Button>
                </div>
              </div>
            )}

            <div className="flex items-center justify-center gap-2 text-sm text-muted-foreground">
              <RefreshCw size={14} className="animate-spin" />
              Aguardando confirmação do pagamento...
            </div>
          </CardContent>
        </Card>
      )}

      {/* Invoice History */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg flex items-center gap-2">
            <CreditCard size={20} />
            Histórico de Faturas
          </CardTitle>
        </CardHeader>
        <CardContent>
          {(!invoices || invoices.length === 0) ? (
            <p className="text-center text-muted-foreground py-6">Nenhuma fatura encontrada.</p>
          ) : (
            <div className="space-y-3">
              {invoices.map((inv) => {
                const isPaid = inv.status === "paid";
                const isOverdue = inv.status === "overdue" || inv.status === "failed";
                return (
                  <div
                    key={inv.id}
                    className="flex items-center justify-between p-3 rounded-lg bg-muted/30 border border-border"
                  >
                    <div className="flex items-center gap-3">
                      <div className={`p-1.5 rounded-lg ${isPaid ? "bg-green-500/10 text-green-600" : isOverdue ? "bg-destructive/10 text-destructive" : "bg-amber-500/10 text-amber-500"}`}>
                        {isPaid ? <CheckCircle size={16} /> : isOverdue ? <XCircle size={16} /> : <Clock size={16} />}
                      </div>
                      <div>
                        <span className="font-medium text-sm">R$ {Number(inv.amount).toFixed(2)}</span>
                        <p className="text-xs text-muted-foreground">
                          {inv.due_date
                            ? format(new Date(inv.due_date + "T12:00:00"), "dd/MM/yyyy")
                            : format(new Date(inv.created_at), "dd/MM/yyyy")}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      {!isPaid && (
                        <Button
                          variant="outline"
                          size="sm"
                          className="h-8 text-[10px] gap-1 px-2"
                          onClick={async () => {
                            if (inv.payment_id && inv.pix_qr_code_text) {
                              setPixData({
                                payment_id: inv.payment_id,
                                pix_qr_code: inv.pix_qr_code,
                                pix_qr_code_text: inv.pix_qr_code_text,
                                amount: inv.amount,
                                // We don't have expiration here but it's okay, user can just re-generate if expired
                              });
                              setPolling(true);
                            } else {
                              // If no PIX data yet, trigger the generation for this specific invoice
                              setGeneratingPix(true);
                              try {
                                const { data, error } = await supabase.functions.invoke("saas-payment", {
                                  body: {
                                    action: "generate_billing_pix",
                                    invoice_id: inv.id,
                                    barbershop_id: barbershopId,
                                  },
                                });
                                if (error) throw new Error(error.message);
                                setPixData({
                                  payment_id: data.payment_id,
                                  pix_qr_code: data.pix_qr_code,
                                  pix_qr_code_text: data.pix_qr_code_text,
                                  amount: data.amount,
                                  expiration: data.expiration,
                                });
                                setPolling(true);
                              } catch (err: any) {
                                toast({ title: "Erro", description: err.message, variant: "destructive" });
                              } finally {
                                setGeneratingPix(false);
                              }
                            }
                          }}
                        >
                          <QrCode size={12} />
                          Pagar
                        </Button>
                      )}
                      <Badge
                        variant={isPaid ? "default" : isOverdue ? "destructive" : "secondary"}
                        className="text-[10px] py-0 h-5"
                      >
                        {isPaid
                          ? "Pago"
                          : isOverdue
                          ? inv.status === "failed" ? "Falhou" : "Vencido"
                          : inv.status === "awaiting_payment"
                          ? "Aguardando"
                          : "Pendente"}
                      </Badge>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
};

export default AdminAssinaturaPage;
