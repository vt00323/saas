import { useState, useEffect, useCallback } from "react";
import { useTenant } from "@/contexts/TenantContext";
import { supabase } from "@/integrations/supabase/client";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import {
  AlertTriangle, Copy, CheckCircle, CreditCard, QrCode,
  CalendarClock, RotateCcw, ShieldAlert, Sparkles, Crown, Zap,
  ArrowLeft, Loader2,
} from "lucide-react";
import { toast } from "sonner";
import { formatDistanceToNow } from "date-fns";
import { ptBR } from "date-fns/locale";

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

const FEATURE_LABELS: Record<string, string> = {
  whatsapp: "WhatsApp",
  gallery: "Galeria",
  reports: "Relatórios",
  products: "Produtos",
  recurring_appointments: "Agend. Recorrentes",
};

const BillingOverlay = () => {
  const { barbershopId, tenantStatus } = useTenant();
  const queryClient = useQueryClient();
  const [step, setStep] = useState<"plans" | "payment">("plans");
  const [selectedPlan, setSelectedPlan] = useState<Plan | null>(null);
  const [generatingPix, setGeneratingPix] = useState(false);
  const [copied, setCopied] = useState(false);
  const [pixData, setPixData] = useState<{
    payment_id: string;
    pix_qr_code: string | null;
    pix_qr_code_text: string | null;
    amount: number;
    expiration?: string;
  } | null>(null);
  const [countdown, setCountdown] = useState(0);
  const [polling, setPolling] = useState(false);

  const shouldShow = tenantStatus === "blocked" || tenantStatus === "canceled";

  // Check if there's an existing subscription (existing customer vs trial expiry)
  const { data: existingSub } = useQuery({
    queryKey: ["billing-overlay-sub", barbershopId],
    queryFn: async () => {
      if (!barbershopId) return null;
      const { data } = await supabase
        .from("billing_subscriptions")
        .select("plan_name, plan_id, amount, status, retry_count, max_retries, next_retry_at, pix_key, pix_qr_code, due_date")
        .eq("barbershop_id", barbershopId)
        .maybeSingle();
      return data;
    },
    enabled: !!barbershopId && shouldShow,
  });

  const { data: latestInvoice } = useQuery({
    queryKey: ["billing-latest-invoice", barbershopId],
    queryFn: async () => {
      if (!barbershopId) return null;
      const { data } = await supabase
        .from("billing_invoices")
        .select("*")
        .eq("barbershop_id", barbershopId)
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();
      return data;
    },
    enabled: !!barbershopId && shouldShow,
  });

  const { data: plans } = useQuery({
    queryKey: ["overlay-plans"],
    queryFn: async () => {
      const { data } = await supabase
        .from("plans")
        .select("id, name, price, limits, recommended")
        .eq("is_active", true)
        .order("price", { ascending: true });
      return (data || []) as Plan[];
    },
    enabled: shouldShow,
  });

  const isNewCustomer = !existingSub || !existingSub.plan_id;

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
        toast.success("Pagamento confirmado! Seu acesso foi restaurado.");
        queryClient.invalidateQueries({ queryKey: ["billing-overlay-sub"] });
        queryClient.invalidateQueries({ queryKey: ["billing-latest-invoice"] });
      }
    } catch { /* silent */ }
  }, [pixData?.payment_id, barbershopId, queryClient]);

  useEffect(() => {
    if (!polling || !pixData?.payment_id) return;
    const interval = setInterval(checkPaymentStatus, 12000);
    return () => clearInterval(interval);
  }, [polling, pixData?.payment_id, checkPaymentStatus]);

  if (!shouldShow) return null;

  const handleSelectPlan = (plan: Plan) => {
    setSelectedPlan(plan);
    setStep("payment");
  };

  const generatePix = async () => {
    if (!selectedPlan || !barbershopId) return;
    setGeneratingPix(true);
    try {
      const { data, error } = await supabase.functions.invoke("saas-payment", {
        body: {
          action: "subscribe_plan",
          barbershop_id: barbershopId,
          plan_id: selectedPlan.id,
        },
      });
      if (error) throw new Error(error.message);
      if (data?.paid) {
        toast.success("Pagamento já confirmado!");
        queryClient.invalidateQueries({ queryKey: ["billing-overlay-sub"] });
        return;
      }
      setPixData({
        payment_id: data.payment_id,
        pix_qr_code: data.pix_qr_code,
        pix_qr_code_text: data.pix_qr_code_text,
        amount: data.amount || selectedPlan.price,
        expiration: data.expiration,
      });
      setPolling(true);
    } catch (err: any) {
      toast.error("Erro ao gerar pagamento: " + (err.message || "Tente novamente"));
    } finally {
      setGeneratingPix(false);
    }
  };

  const generateExistingPix = async () => {
    if (!latestInvoice || !barbershopId) return;
    setGeneratingPix(true);
    try {
      const { data, error } = await supabase.functions.invoke("saas-payment", {
        body: {
          action: "generate_billing_pix",
          invoice_id: latestInvoice.id,
          barbershop_id: barbershopId,
        },
      });
      if (error) throw new Error(error.message);
      if (data?.paid) {
        toast.success("Pagamento já confirmado!");
        queryClient.invalidateQueries({ queryKey: ["billing-overlay-sub"] });
        return;
      }
      setPixData({
        payment_id: data.payment_id,
        pix_qr_code: data.pix_qr_code,
        pix_qr_code_text: data.pix_qr_code_text,
        amount: data.amount || Number(latestInvoice.amount),
        expiration: data.expiration,
      });
      setPolling(true);
    } catch (err: any) {
      toast.error("Erro ao gerar PIX: " + (err.message || "Tente novamente"));
    } finally {
      setGeneratingPix(false);
    }
  };

  const copyPixCode = () => {
    const text = pixData?.pix_qr_code_text;
    if (text) {
      navigator.clipboard.writeText(text);
      setCopied(true);
      toast.success("Código PIX copiado!");
      setTimeout(() => setCopied(false), 3000);
    }
  };

  const minutes = Math.floor(countdown / 60);
  const seconds = countdown % 60;

  // ── EXISTING CUSTOMER (has subscription, blocked for non-payment) ──
  if (!isNewCustomer) {
    const retryCount = existingSub?.retry_count || 0;
    const maxRetries = existingSub?.max_retries || 3;
    const retryProgress = maxRetries > 0 ? (retryCount / maxRetries) * 100 : 0;
    const isLastAttempt = retryCount >= maxRetries - 1;
    const nextRetry = existingSub?.next_retry_at;
    const amount = Number(latestInvoice?.amount || existingSub?.amount || 0);

    return (
      <Dialog open={true}>
        <DialogContent className="sm:max-w-md [&>button]:hidden" onInteractOutside={(e) => e.preventDefault()}>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-destructive">
              <AlertTriangle size={20} />
              Acesso Suspenso
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <p className="text-sm text-muted-foreground">
              Sua assinatura está{" "}
              <Badge variant="destructive" className="ml-1">bloqueada</Badge>
              . Regularize o pagamento para restaurar o acesso.
            </p>

            {retryCount > 0 && (
              <div className="space-y-2 bg-muted/50 rounded-md p-3">
                <div className="flex items-center justify-between text-xs">
                  <span className="flex items-center gap-1.5 text-muted-foreground">
                    <RotateCcw size={12} /> Tentativa {retryCount} de {maxRetries}
                  </span>
                  {isLastAttempt && (
                    <Badge variant="destructive" className="text-[10px]">
                      <ShieldAlert size={10} className="mr-1" /> Última tentativa
                    </Badge>
                  )}
                </div>
                <Progress value={retryProgress} className="h-1.5" />
                {nextRetry && (
                  <p className="text-[11px] text-muted-foreground flex items-center gap-1">
                    <CalendarClock size={11} />
                    Próxima: {formatDistanceToNow(new Date(nextRetry), { addSuffix: true, locale: ptBR })}
                  </p>
                )}
              </div>
            )}

            {/* PIX section */}
            {pixData ? (
              <PixPaymentBlock
                pixData={pixData}
                countdown={countdown}
                minutes={minutes}
                seconds={seconds}
                copied={copied}
                onCopy={copyPixCode}
              />
            ) : (
              <Card className="border-primary/30">
                <CardContent className="p-4 text-center space-y-3">
                  <p className="text-2xl font-bold text-primary">R$ {amount.toFixed(2)}</p>
                  <p className="text-sm text-muted-foreground">Plano {existingSub?.plan_name}</p>
                  <Button className="w-full gap-2" onClick={generateExistingPix} disabled={generatingPix}>
                    {generatingPix ? <Loader2 size={16} className="animate-spin" /> : <QrCode size={16} />}
                    Gerar PIX para pagamento
                  </Button>
                </CardContent>
              </Card>
            )}

            <Button variant="ghost" className="w-full text-xs text-muted-foreground" onClick={() => {
              toast.info("Após a confirmação do pagamento, o acesso será restaurado automaticamente.");
            }}>
              <CheckCircle size={14} className="mr-1" /> Já realizei o pagamento
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    );
  }

  // ── NEW CUSTOMER (trial expired, no subscription) ──
  return (
    <Dialog open={true}>
      <DialogContent
        className="sm:max-w-lg max-h-[90vh] overflow-y-auto [&>button]:hidden"
        onInteractOutside={(e) => e.preventDefault()}
      >
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            {step === "payment" ? (
              <>
                <QrCode size={20} className="text-primary" />
                Pagamento — {selectedPlan?.name}
              </>
            ) : (
              <>
                <Sparkles size={20} className="text-primary" />
                Escolha seu Plano
              </>
            )}
          </DialogTitle>
        </DialogHeader>

        {step === "plans" && (
          <div className="space-y-4">
            <p className="text-sm text-muted-foreground">
              Seu período de teste encerrou. Seus dados estão salvos!
              Escolha um plano para continuar usando o sistema.
            </p>

            <div className="space-y-3">
              {plans?.map((plan) => {
                const PlanIcon = PLAN_ICONS[plan.name] || Zap;
                const limits = plan.limits as Record<string, unknown>;
                const features = Object.entries(limits)
                  .filter(([, v]) => v === true)
                  .map(([k]) => FEATURE_LABELS[k] || k);

                return (
                  <Card
                    key={plan.id}
                    className={`cursor-pointer transition-all hover:shadow-md border-2 ${
                      plan.recommended
                        ? "border-primary bg-primary/5"
                        : "border-border hover:border-primary/50"
                    }`}
                    onClick={() => handleSelectPlan(plan)}
                  >
                    <CardContent className="p-4">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-3">
                          <div className={`p-2 rounded-lg ${
                            plan.recommended ? "bg-primary/10 text-primary" : "bg-muted text-muted-foreground"
                          }`}>
                            <PlanIcon size={20} />
                          </div>
                          <div>
                            <div className="flex items-center gap-2">
                              <h3 className="font-bold">{plan.name}</h3>
                              {plan.recommended && (
                                <Badge className="bg-primary text-primary-foreground text-[10px]">
                                  Mais Popular
                                </Badge>
                              )}
                            </div>
                            {features.length > 0 && (
                              <p className="text-xs text-muted-foreground mt-0.5">
                                {features.join(" • ")}
                              </p>
                            )}
                          </div>
                        </div>
                        <div className="text-right">
                          <p className="text-lg font-bold">R$ {plan.price.toFixed(2)}</p>
                          <p className="text-[11px] text-muted-foreground">/mês</p>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          </div>
        )}

        {step === "payment" && selectedPlan && (
          <div className="space-y-4">
            <Button variant="ghost" size="sm" className="gap-1 -ml-2 text-muted-foreground" onClick={() => {
              setStep("plans");
              setPixData(null);
              setPolling(false);
            }}>
              <ArrowLeft size={14} /> Trocar plano
            </Button>

            <Card className="border-primary/30">
              <CardContent className="p-4 flex items-center justify-between">
                <div>
                  <p className="font-bold">{selectedPlan.name}</p>
                  <p className="text-xs text-muted-foreground">Assinatura mensal</p>
                </div>
                <p className="text-2xl font-bold text-primary">R$ {selectedPlan.price.toFixed(2)}</p>
              </CardContent>
            </Card>

            {pixData ? (
              <PixPaymentBlock
                pixData={pixData}
                countdown={countdown}
                minutes={minutes}
                seconds={seconds}
                copied={copied}
                onCopy={copyPixCode}
              />
            ) : (
              <div className="space-y-3">
                <p className="text-sm text-muted-foreground text-center">
                  Selecione a forma de pagamento:
                </p>
                <Button
                  className="w-full gap-2 h-12"
                  onClick={generatePix}
                  disabled={generatingPix}
                >
                  {generatingPix ? (
                    <Loader2 size={18} className="animate-spin" />
                  ) : (
                    <QrCode size={18} />
                  )}
                  Pagar com PIX
                </Button>
                <Button
                  variant="outline"
                  className="w-full gap-2 h-12"
                  disabled
                >
                  <CreditCard size={18} />
                  Cartão de Crédito (em breve)
                </Button>
              </div>
            )}

            <p className="text-[11px] text-center text-muted-foreground">
              Após a confirmação do pagamento, o acesso será restaurado automaticamente.
            </p>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
};

// ── Shared PIX display block ──
function PixPaymentBlock({
  pixData,
  countdown,
  minutes,
  seconds,
  copied,
  onCopy,
}: {
  pixData: { pix_qr_code: string | null; pix_qr_code_text: string | null; amount: number };
  countdown: number;
  minutes: number;
  seconds: number;
  copied: boolean;
  onCopy: () => void;
}) {
  return (
    <Card className="border-primary/30">
      <CardContent className="p-4 space-y-3 text-center">
        <p className="text-2xl font-bold text-primary">R$ {pixData.amount.toFixed(2)}</p>

        {countdown > 0 && (
          <Badge variant="outline" className="text-xs">
            Expira em {minutes}:{seconds.toString().padStart(2, "0")}
          </Badge>
        )}

        {pixData.pix_qr_code && (
          <img
            src={`data:image/png;base64,${pixData.pix_qr_code}`}
            alt="QR Code PIX"
            className="mx-auto w-48 h-48 rounded-lg border"
          />
        )}

        {pixData.pix_qr_code_text && (
          <div className="space-y-1.5">
            <p className="text-xs text-muted-foreground font-medium">Código PIX (copia e cola)</p>
            <div className="flex items-center gap-2">
              <code className="flex-1 text-xs bg-muted p-2 rounded break-all max-h-16 overflow-hidden">
                {pixData.pix_qr_code_text.slice(0, 80)}...
              </code>
              <Button size="icon" variant="outline" className="shrink-0 h-8 w-8" onClick={onCopy}>
                {copied ? <CheckCircle size={14} className="text-green-500" /> : <Copy size={14} />}
              </Button>
            </div>
          </div>
        )}

        <div className="flex items-center gap-2 text-xs text-green-600 dark:text-green-400 justify-center">
          <Loader2 size={12} className="animate-spin" />
          Aguardando confirmação do pagamento...
        </div>
      </CardContent>
    </Card>
  );
}

export default BillingOverlay;
