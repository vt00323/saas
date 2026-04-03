import { useState } from "react";
import { useTenant } from "@/contexts/TenantContext";
import { supabase } from "@/integrations/supabase/client";
import { useQuery } from "@tanstack/react-query";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { AlertTriangle, Copy, CheckCircle, CreditCard, QrCode, CalendarClock, RotateCcw, ShieldAlert } from "lucide-react";
import { toast } from "sonner";
import { format, formatDistanceToNow } from "date-fns";
import { ptBR } from "date-fns/locale";

const BillingOverlay = () => {
  const { barbershopId, tenantStatus, billingDueDate } = useTenant();
  const [copied, setCopied] = useState(false);

  const shouldShow = tenantStatus === "blocked" || tenantStatus === "canceled";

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

  const { data: billing } = useQuery({
    queryKey: ["billing-subscription", barbershopId],
    queryFn: async () => {
      if (!barbershopId) return null;
      const { data } = await supabase
        .from("billing_subscriptions")
        .select("*")
        .eq("barbershop_id", barbershopId)
        .maybeSingle();
      return data;
    },
    enabled: !!barbershopId && shouldShow,
  });

  const { data: billingConfig } = useQuery({
    queryKey: ["public-billing-config"],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("get_public_billing_config" as any as any);
      if (error) return null;
      return data as { pix_key: string | null; receiver_name: string | null; bank: string | null } | null;
    },
    enabled: shouldShow,
  });

  const { data: paymentMethod } = useQuery({
    queryKey: ["billing-payment-method", barbershopId],
    queryFn: async () => {
      if (!barbershopId) return null;
      const { data } = await supabase
        .from("billing_payment_methods" as any)
        .select("*")
        .eq("barbershop_id", barbershopId)
        .eq("is_default", true)
        .maybeSingle();
      return data as any;
    },
    enabled: !!barbershopId && shouldShow,
  });

  const masterPixKey = billingConfig?.pix_key || null;

  if (!shouldShow) return null;

  const amount = latestInvoice?.amount || billing?.amount || 0;
  const pixKey = billing?.pix_key || masterPixKey || "";
  const pixQrCode = latestInvoice?.pix_qr_code || billing?.pix_qr_code || "";
  const pixQrCodeText = latestInvoice?.pix_qr_code_text || "";
  const dueDate = latestInvoice?.due_date || billing?.due_date || billingDueDate;
  const attemptNumber = latestInvoice?.attempt_number || 0;
  const invoiceStatus = latestInvoice?.status || "pending";
  const invoicePaymentMethod = latestInvoice?.payment_method || "pix";
  const retryCount = billing?.retry_count || 0;
  const maxRetries = billing?.max_retries || 3;
  const nextRetry = billing?.next_retry_at;
  const retryProgress = maxRetries > 0 ? (retryCount / maxRetries) * 100 : 0;
  const isLastAttempt = retryCount >= maxRetries - 1;
  const hasCard = paymentMethod?.type === "card_mercadopago";
  const cardInfo = hasCard ? `${paymentMethod?.card_brand || "Cartão"} •••• ${paymentMethod?.card_last_four || ""}` : null;

  const copyPixKey = () => {
    const textToCopy = pixQrCodeText || pixKey;
    if (textToCopy) {
      navigator.clipboard.writeText(textToCopy);
      setCopied(true);
      toast.success("Chave PIX copiada!");
      setTimeout(() => setCopied(false), 3000);
    }
  };

  const handlePaid = () => {
    toast.info("Obrigado! O pagamento será verificado em breve. Se confirmado, seu acesso será liberado automaticamente.");
  };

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
            <Badge variant="destructive" className="ml-1">
              {tenantStatus === "blocked" ? "bloqueada" : "cancelada"}
            </Badge>
            . Regularize o pagamento para restaurar o acesso.
          </p>

          {/* Card charge status */}
          {hasCard && invoicePaymentMethod === "card_mercadopago" && invoiceStatus === "pending" && (
            <div className="bg-primary/5 border border-primary/20 rounded-md p-3 space-y-1">
              <div className="flex items-center gap-2 text-sm font-medium text-primary">
                <CreditCard size={14} />
                Tentando cobrança automática...
              </div>
              <p className="text-xs text-muted-foreground">
                {cardInfo} — aguardando processamento
              </p>
            </div>
          )}

          {/* Card failed notice */}
          {hasCard && invoicePaymentMethod === "pix" && latestInvoice?.error_message?.includes("fallback") && (
            <div className="bg-yellow-500/10 border border-yellow-500/20 rounded-md p-3 space-y-1">
              <div className="flex items-center gap-2 text-sm font-medium text-yellow-700">
                <CreditCard size={14} />
                Cobrança automática falhou
              </div>
              <p className="text-xs text-muted-foreground">
                {cardInfo} — utilize o PIX abaixo para regularizar
              </p>
            </div>
          )}

          {/* Retry progress */}
          {retryCount > 0 && (
            <div className="space-y-2 bg-muted/50 rounded-md p-3">
              <div className="flex items-center justify-between text-xs">
                <span className="flex items-center gap-1.5 text-muted-foreground">
                  <RotateCcw size={12} />
                  Tentativa {retryCount} de {maxRetries}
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
                  Próxima tentativa: {formatDistanceToNow(new Date(nextRetry), { addSuffix: true, locale: ptBR })}
                </p>
              )}
              {isLastAttempt && (
                <p className="text-[11px] text-destructive font-medium">
                  ⚠️ Se não pagar, seu sistema será bloqueado permanentemente.
                </p>
              )}
            </div>
          )}

          {/* Invoice status */}
          {latestInvoice && (
            <div className="flex items-center gap-2 text-xs bg-muted/50 rounded-md p-2">
              <RotateCcw size={14} className="text-muted-foreground" />
              <span className="text-muted-foreground">
                Fatura #{attemptNumber} — Status:{" "}
                <Badge variant="outline" className="text-[10px] ml-1">
                  {invoiceStatus === "pending" ? "Pendente" :
                   invoiceStatus === "overdue" ? "Vencida" :
                   invoiceStatus === "failed" ? "Falhou" :
                   invoiceStatus === "paid" ? "Paga" :
                   invoiceStatus === "manual_review" ? "Em análise" : invoiceStatus}
                </Badge>
                {invoicePaymentMethod && (
                  <Badge variant="secondary" className="text-[10px] ml-1">
                    {invoicePaymentMethod === "card_mercadopago" ? "Cartão" : "PIX"}
                  </Badge>
                )}
              </span>
            </div>
          )}

          {/* PIX payment section */}
          {amount > 0 && (
            <Card className="border-primary/30">
              <CardContent className="p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-sm text-muted-foreground flex items-center gap-1.5">
                    <QrCode size={14} /> Pague via PIX
                  </span>
                  <span className="text-xl font-bold text-primary">
                    R$ {Number(amount).toFixed(2)}
                  </span>
                </div>

                {dueDate && (
                  <div className="flex items-center justify-between">
                    <span className="text-sm text-muted-foreground">Vencimento</span>
                    <span className="text-sm font-medium">
                      {format(new Date(dueDate), "dd/MM/yyyy")}
                    </span>
                  </div>
                )}

                {pixQrCode && (
                  <div className="flex flex-col items-center gap-2 py-3">
                    <img
                      src={`data:image/png;base64,${pixQrCode}`}
                      alt="QR Code PIX"
                      className="w-48 h-48 rounded-lg border"
                    />
                  </div>
                )}

                {(pixQrCodeText || pixKey) && (
                  <div className="space-y-1.5">
                    <p className="text-xs text-muted-foreground font-medium">Chave PIX (copia e cola)</p>
                    <div className="flex items-center gap-2">
                      <code className="flex-1 text-xs bg-muted p-2 rounded break-all">
                        {pixQrCodeText || pixKey}
                      </code>
                      <Button size="icon" variant="outline" className="shrink-0 h-8 w-8" onClick={copyPixKey}>
                        {copied ? <CheckCircle size={14} className="text-green-500" /> : <Copy size={14} />}
                      </Button>
                    </div>
                  </div>
                )}

                {billingConfig?.receiver_name && (
                  <p className="text-xs text-muted-foreground text-center">
                    Destinatário: {billingConfig.receiver_name}
                    {billingConfig.bank && ` • ${billingConfig.bank}`}
                  </p>
                )}
              </CardContent>
            </Card>
          )}

          {!amount && !pixKey && (
            <Card>
              <CardContent className="p-4 text-center">
                <CreditCard size={32} className="mx-auto mb-2 text-muted-foreground" />
                <p className="text-sm text-muted-foreground">
                  Entre em contato com o suporte para regularizar sua situação.
                </p>
              </CardContent>
            </Card>
          )}

          <Button className="w-full" onClick={handlePaid}>
            <CheckCircle size={16} className="mr-2" />
            Já realizei o pagamento
          </Button>

          <p className="text-[11px] text-center text-muted-foreground">
            Após a confirmação do pagamento, o acesso será restaurado automaticamente.
          </p>
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default BillingOverlay;
