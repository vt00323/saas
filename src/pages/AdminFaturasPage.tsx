import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useTenant } from "@/contexts/TenantContext";
import { useToast } from "@/hooks/use-toast";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Receipt, CheckCircle, Clock, AlertTriangle, CreditCard,
  Download, QrCode, Calendar, DollarSign, RefreshCw, Copy
} from "lucide-react";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";

type Invoice = {
  id: string;
  amount: number;
  status: string;
  payment_method: string | null;
  due_date: string | null;
  paid_at: string | null;
  created_at: string;
  pix_qr_code: string | null;
  pix_qr_code_text: string | null;
};

type Subscription = {
  plan_name: string;
  status: string;
  next_billing_at: string | null;
  amount: number;
};

const statusConfig: Record<string, { label: string; color: string; icon: React.ElementType }> = {
  paid: { label: "Pago", color: "bg-green-500/10 text-green-600 dark:text-green-400", icon: CheckCircle },
  pending: { label: "Pendente", color: "bg-amber-500/10 text-amber-500", icon: Clock },
  awaiting_payment: { label: "Aguardando", color: "bg-amber-500/10 text-amber-500", icon: Clock },
  failed: { label: "Falhou", color: "bg-destructive/10 text-destructive", icon: AlertTriangle },
  overdue: { label: "Atrasado", color: "bg-destructive/10 text-destructive", icon: AlertTriangle },
};

const AdminFaturasPage = () => {
  const { barbershopId } = useTenant();
  const { toast } = useToast();
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [subscription, setSubscription] = useState<Subscription | null>(null);
  const [loading, setLoading] = useState(true);
  const [pixModal, setPixModal] = useState<Invoice | null>(null);
  const [generatingPix, setGeneratingPix] = useState(false);

  const fetchData = async () => {
    if (!barbershopId) return;
    const [invRes, subRes] = await Promise.all([
      supabase
        .from("billing_invoices")
        .select("id, amount, status, payment_method, due_date, paid_at, created_at, pix_qr_code, pix_qr_code_text")
        .eq("barbershop_id", barbershopId)
        .order("created_at", { ascending: false }),
      supabase
        .from("billing_subscriptions")
        .select("plan_name, status, next_billing_at, amount")
        .eq("barbershop_id", barbershopId)
        .maybeSingle(),
    ]);
    setInvoices((invRes.data || []) as Invoice[]);
    setSubscription(subRes.data as Subscription | null);
    setLoading(false);
  };

  useEffect(() => {
    fetchData();
  }, [barbershopId]);

  const handlePayNow = async (invoice: Invoice) => {
    setGeneratingPix(true);
    try {
      const { data, error } = await supabase.functions.invoke("saas-payment", {
        body: { 
          action: "generate_billing_pix", 
          invoice_id: invoice.id, 
          barbershop_id: barbershopId 
        },
      });
      if (error) throw error;
      
      if (data?.pix_qr_code) {
        const updatedInvoice = { 
          ...invoice, 
          pix_qr_code: data.pix_qr_code, 
          pix_qr_code_text: data.pix_qr_code_text,
          amount: data.amount || invoice.amount
        };
        setPixModal(updatedInvoice);
        // Refresh list to show "awaiting_payment" status
        fetchData();
      } else {
        setPixModal(invoice);
      }
    } catch (err: any) {
      console.error("Error generating PIX:", err);
      toast({ 
        title: "Erro ao gerar PIX", 
        description: err.message || "Tente novamente em instantes.", 
        variant: "destructive" 
      });
    } finally {
      setGeneratingPix(false);
    }
  };

  const copyPixCode = (code: string) => {
    navigator.clipboard.writeText(code);
    toast({ title: "Código PIX copiado!" });
  };

  const isOverdue = subscription?.status === "overdue" || subscription?.status === "past_due";

  if (loading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-8 w-48" />
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {[1, 2, 3].map(i => <Skeleton key={i} className="h-28" />)}
        </div>
        <Skeleton className="h-64" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-2">
        <Receipt size={24} className="text-primary" />
        <h1 className="text-2xl font-bold">Minhas Faturas</h1>
      </div>

      {/* Subscription info */}
      {subscription && (
        <Card className={`bg-card border ${isOverdue ? "border-destructive" : "border-border"}`}>
          <CardContent className="p-5">
            <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
              <div>
                <div className="flex items-center gap-2 mb-1">
                  <CreditCard size={18} className="text-primary" />
                  <h2 className="text-lg font-bold">Plano {subscription.plan_name}</h2>
                  <Badge className={subscription.status === "active" ? "bg-green-500/10 text-green-600" : "bg-destructive/10 text-destructive"}>
                    {subscription.status === "active" ? "Ativo" : "Inativo"}
                  </Badge>
                </div>
                <p className="text-sm text-muted-foreground">
                  R$ {Number(subscription.amount).toFixed(2)}/mês
                </p>
                {subscription.next_billing_at && (
                  <p className="text-xs text-muted-foreground flex items-center gap-1 mt-1">
                    <Calendar size={12} />
                    Próxima cobrança: {new Date(subscription.next_billing_at).toLocaleDateString("pt-BR")}
                  </p>
                )}
              </div>
              {isOverdue && (
                <div className="flex items-center gap-2 text-destructive">
                  <AlertTriangle size={18} />
                  <span className="text-sm font-medium">Pagamento em atraso</span>
                </div>
              )}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Invoice list */}
      {invoices.length === 0 ? (
        <Card className="bg-card border-border">
          <CardContent className="p-8 text-center">
            <Receipt size={40} className="mx-auto text-muted-foreground/50 mb-3" />
            <p className="text-muted-foreground">Nenhuma fatura encontrada.</p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {invoices.map(inv => {
            const cfg = statusConfig[inv.status] || statusConfig.pending;
            const StatusIcon = cfg.icon;
            const canPay = inv.status === "pending" || inv.status === "awaiting_payment" || inv.status === "overdue";
            
            return (
              <Card key={inv.id} className="bg-card border-border">
                <CardContent className="p-4">
                  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                    <div className="flex items-start gap-3">
                      <div className={`p-2 rounded-lg ${cfg.color}`}>
                        <StatusIcon size={18} />
                      </div>
                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-semibold">R$ {Number(inv.amount).toFixed(2)}</span>
                          <Badge variant="outline" className={cfg.color}>
                            {cfg.label}
                          </Badge>
                        </div>
                        <p className="text-xs text-muted-foreground mt-0.5">
                          {inv.due_date
                            ? `Vence em ${new Date(inv.due_date + "T12:00:00").toLocaleDateString("pt-BR")}`
                            : `Criado em ${new Date(inv.created_at).toLocaleDateString("pt-BR")}`}
                        </p>
                        {inv.payment_method && (
                          <p className="text-xs text-muted-foreground capitalize">
                            {inv.payment_method === "pix" ? "PIX" : inv.payment_method}
                          </p>
                        )}
                        {inv.paid_at && (
                          <p className="text-xs text-green-600 dark:text-green-400">
                            Pago em {new Date(inv.paid_at).toLocaleDateString("pt-BR")}
                          </p>
                        )}
                      </div>
                    </div>
                    <div className="flex gap-2">
                      {canPay && (
                        <Button 
                          size="sm" 
                          onClick={() => handlePayNow(inv)} 
                          disabled={generatingPix}
                          className="gap-1.5"
                        >
                          {generatingPix ? (
                            <RefreshCw size={14} className="animate-spin" />
                          ) : (
                            <QrCode size={14} />
                          )}
                          Pagar agora
                        </Button>
                      )}
                      {inv.status === "paid" && (
                        <Button size="sm" variant="outline" className="gap-1.5"
                          onClick={() => toast({ title: "Recibo disponível em breve" })}>
                          <Download size={14} /> Recibo
                        </Button>
                      )}
                    </div>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {/* PIX Modal */}
      <Dialog open={!!pixModal} onOpenChange={() => setPixModal(null)}>
        <DialogContent className="bg-card border-border max-w-sm">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <QrCode size={20} className="text-primary" /> Pagamento PIX
            </DialogTitle>
          </DialogHeader>
          {pixModal && (
            <div className="space-y-4 text-center">
              <p className="text-2xl font-bold">R$ {Number(pixModal.amount).toFixed(2)}</p>
              {pixModal.pix_qr_code ? (
                <div className="flex justify-center">
                  <img 
                    src={pixModal.pix_qr_code.startsWith('data:') ? pixModal.pix_qr_code : `data:image/png;base64,${pixModal.pix_qr_code}`} 
                    alt="QR Code PIX" 
                    className="w-48 h-48 rounded-lg border border-border" 
                  />
                </div>
              ) : (
                <div className="bg-muted rounded-lg p-6">
                  <p className="text-sm text-muted-foreground">QR Code não disponível. Use o código abaixo.</p>
                </div>
              )}
              {pixModal.pix_qr_code_text && (
                <div>
                  <p className="text-xs text-muted-foreground mb-2">Código PIX (Copia e Cola):</p>
                  <div className="flex items-center gap-2 bg-muted rounded-lg p-2">
                    <div className="flex-1 overflow-hidden">
                      <p className="text-[10px] break-all text-left text-muted-foreground line-clamp-2">
                        {pixModal.pix_qr_code_text}
                      </p>
                    </div>
                    <Button size="icon" variant="ghost" className="h-8 w-8 shrink-0"
                      onClick={() => copyPixCode(pixModal.pix_qr_code_text!)}>
                      <Copy size={14} />
                    </Button>
                  </div>
                </div>
              )}
              <div className="flex items-center justify-center gap-2 text-sm text-muted-foreground mt-2">
                <RefreshCw size={14} className="animate-spin" />
                Aguardando confirmação...
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default AdminFaturasPage;