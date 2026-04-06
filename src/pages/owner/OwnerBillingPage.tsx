import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Separator } from "@/components/ui/separator";
import { toast } from "sonner";
import {
  AlertTriangle, Clock, CheckCircle, Ban, DollarSign, QrCode,
  RefreshCw, TrendingUp, Zap, Receipt, RotateCcw, History, Filter, CreditCard, KeyRound, Camera
} from "lucide-react";
import { differenceInDays, format } from "date-fns";
import { ptBR } from "date-fns/locale";

const OwnerBillingPage = () => {
  const queryClient = useQueryClient();
  const [filter, setFilter] = useState("all");
  const [invoiceFilter, setInvoiceFilter] = useState("all");
  const [pixDialogOpen, setPixDialogOpen] = useState(false);
  const [timelineDialogOpen, setTimelineDialogOpen] = useState(false);
  const [selectedTenant, setSelectedTenant] = useState<any>(null);
  const [pixForm, setPixForm] = useState({ pix_key: "", amount: "" });

  const invalidateAll = () => {
    queryClient.invalidateQueries({ queryKey: ["owner-billing-tenants"] });
    queryClient.invalidateQueries({ queryKey: ["owner-billing-invoices"] });
    queryClient.invalidateQueries({ queryKey: ["tenant-invoices"] });
    queryClient.invalidateQueries({ queryKey: ["tenant-payment-methods"] });
  };

  const { data: tenants, isLoading } = useQuery({
    queryKey: ["owner-billing-tenants"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("barbershops")
        .select("*, plans(name, price)")
        .is("deleted_at", null)
        .order("name");
      if (error) throw error;

      const { data: subs } = await supabase.from("billing_subscriptions").select("*");
      const subsMap = new Map((subs || []).map((s: any) => [s.barbershop_id, s]));

      const { data: pms } = await supabase.from("billing_payment_methods" as any).select("*").eq("is_default", true);
      const pmMap = new Map(((pms || []) as any[]).map((p: any) => [p.barbershop_id, p]));

      return (data || []).map((t: any) => ({
        ...t,
        billing: subsMap.get(t.id) || null,
        paymentMethod: pmMap.get(t.id) || null,
      }));
    },
  });

  const { data: masterPixKey } = useQuery({
    queryKey: ["owner-pix-master-billing"],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("get_public_billing_config" as any as any);
      if (error) return null;
      const config = data as { pix_key: string | null } | null;
      return config?.pix_key || null;
    },
  });

  const { data: invoices } = useQuery({
    queryKey: ["owner-billing-invoices"],
    queryFn: async () => {
      const { data } = await supabase
        .from("billing_invoices")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(200);
      return data || [];
    },
  });

  const { data: snapshots } = useQuery({
    queryKey: ["owner-metrics-snapshots"],
    queryFn: async () => {
      const { data } = await supabase
        .from("saas_metrics_snapshots")
        .select("*")
        .order("snapshot_date", { ascending: false })
        .limit(30);
      return data || [];
    },
  });

  const { data: tenantInvoices } = useQuery({
    queryKey: ["tenant-invoices", selectedTenant?.id],
    queryFn: async () => {
      if (!selectedTenant?.id) return [];
      const { data } = await supabase
        .from("billing_invoices")
        .select("*")
        .eq("barbershop_id", selectedTenant.id)
        .order("created_at", { ascending: false })
        .limit(50);
      return data || [];
    },
    enabled: !!selectedTenant?.id && timelineDialogOpen,
  });

  const { data: tenantAttempts } = useQuery({
    queryKey: ["tenant-attempts", selectedTenant?.id],
    queryFn: async () => {
      if (!selectedTenant?.id) return [];
      const { data } = await supabase
        .from("billing_attempts" as any)
        .select("*")
        .eq("barbershop_id", selectedTenant.id)
        .order("created_at", { ascending: false })
        .limit(100);
      return (data || []) as any[];
    },
    enabled: !!selectedTenant?.id && timelineDialogOpen,
  });

  // === ALL ACTIONS VIA RPC ===
  const markAsPaid = async (id: string) => {
    const { error } = await supabase.rpc("confirm_billing_payment" as any, {
      _barbershop_id: id,
      _payment_id: "manual_" + Date.now(),
    });
    if (error) { toast.error("Erro: " + error.message); return; }
    invalidateAll();
    toast.success("Pagamento confirmado!");
  };

  const forceBlock = async (id: string) => {
    const { error } = await supabase.rpc("owner_force_block" as any, { _barbershop_id: id });
    if (error) { toast.error("Erro: " + error.message); return; }
    invalidateAll();
    toast.success("Tenant bloqueado!");
  };

  const reactivate = async (id: string) => {
    const { error } = await supabase.rpc("owner_reactivate_tenant" as any, { _barbershop_id: id });
    if (error) { toast.error("Erro: " + error.message); return; }
    invalidateAll();
    toast.success("Tenant reativado!");
  };

  const resendInvoice = async (invoiceId: string, barbershopId: string) => {
    const { error } = await supabase.rpc("owner_resend_invoice" as any, {
      _invoice_id: invoiceId,
      _barbershop_id: barbershopId,
    });
    if (error) { toast.error("Erro: " + error.message); return; }
    invalidateAll();
    toast.success("Cobrança reenviada!");
  };

  const savePixConfig = async () => {
    if (!selectedTenant) return;
    const amount = parseFloat(pixForm.amount);
    if (!pixForm.pix_key || isNaN(amount) || amount <= 0) {
      toast.error("Preencha a chave PIX e o valor");
      return;
    }
    const { error } = await supabase.rpc("owner_save_pix_config" as any, {
      _barbershop_id: selectedTenant.id,
      _pix_key: pixForm.pix_key,
      _amount: amount,
    });
    if (error) { toast.error("Erro: " + error.message); return; }
    invalidateAll();
    setPixDialogOpen(false);
    toast.success("Cobrança PIX configurada!");
  };

  const now = new Date();

  const enriched = (tenants || []).map((t: any) => {
    const sub = t.billing;
    const dueDate = t.billing_due_date ? new Date(t.billing_due_date) : null;
    const trialEnd = t.trial_ends_at ? new Date(t.trial_ends_at) : null;
    const dueDays = dueDate ? differenceInDays(dueDate, now) : null;
    const trialDays = trialEnd ? differenceInDays(trialEnd, now) : null;
    const isOverdue = t.status === "past_due" || (dueDate && dueDays !== null && dueDays < 0 && t.status === "active");
    const isTrialEnding = t.status === "trial" && trialDays !== null && trialDays <= 3 && trialDays >= 0;
    const billingAmount = sub?.amount || t.plans?.price || 0;
    const hasAutoRetry = sub?.retry_count > 0;
    const tenantInvs = (invoices || []).filter((i: any) => i.barbershop_id === t.id);
    const lastInvoice = tenantInvs[0] || null;
    const hasCard = t.paymentMethod?.type === "card_mercadopago";
    return { ...t, dueDays, trialDays, isOverdue, isTrialEnding, billingAmount, hasAutoRetry, lastInvoice, invoiceCount: tenantInvs.length, hasCard };
  });

  const filtered = enriched.filter((t: any) => {
    if (filter === "overdue") return t.isOverdue;
    if (filter === "trial_ending") return t.isTrialEnding;
    if (filter === "blocked") return t.status === "blocked";
    if (filter === "retrying") return t.hasAutoRetry;
    if (filter === "card") return t.hasCard;
    return true;
  });

  const filteredInvoices = (invoices || []).filter((inv: any) => {
    if (invoiceFilter === "all") return true;
    return inv.status === invoiceFilter;
  });

  const overdueCount = enriched.filter((t: any) => t.isOverdue).length;
  const blockedCount = enriched.filter((t: any) => t.status === "blocked").length;
  const retryingCount = enriched.filter((t: any) => t.hasAutoRetry).length;
  const cardCount = enriched.filter((t: any) => t.hasCard).length;
  const totalMRR = enriched
    .filter((t: any) => t.status === "active")
    .reduce((acc: number, t: any) => acc + (t.billingAmount || 0), 0);

  const latestSnapshot = snapshots?.[0];
  const failedInvoices = (invoices || []).filter((i: any) => i.status === "failed").length;
  const paidInvoices = (invoices || []).filter((i: any) => i.status === "paid").length;
  const recoveryRate = failedInvoices + paidInvoices > 0
    ? ((paidInvoices / (failedInvoices + paidInvoices)) * 100).toFixed(1) : "—";

  const invoiceStatusBadge = (status: string) => {
    const map: Record<string, { variant: "default" | "destructive" | "secondary" | "outline"; label: string }> = {
      paid: { variant: "default", label: "Pago" },
      pending: { variant: "secondary", label: "Pendente" },
      overdue: { variant: "destructive", label: "Vencido" },
      failed: { variant: "destructive", label: "Falhou" },
      awaiting_payment: { variant: "outline", label: "Aguardando" },
      canceled: { variant: "outline", label: "Cancelado" },
      manual_review: { variant: "outline", label: "Revisão Manual" },
    };
    const m = map[status] || { variant: "outline" as const, label: status };
    return <Badge variant={m.variant}>{m.label}</Badge>;
  };

  const paymentMethodBadge = (method: string | null) => {
    if (!method) return null;
    if (method === "card_mercadopago") return <Badge variant="secondary" className="text-[10px]"><CreditCard size={10} className="mr-0.5" />Cartão MP</Badge>;
    return <Badge variant="outline" className="text-[10px]"><QrCode size={10} className="mr-0.5" />PIX</Badge>;
  };

  const originLabel = (origin: string) => {
    const map: Record<string, string> = { auto: "Automático", auto_card: "Cartão Auto", manual: "Manual", webhook: "Webhook", retry: "Retentativa", pix: "PIX", fallback: "Fallback PIX" };
    return map[origin] || origin;
  };

  if (isLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-8 w-48" />
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => <Skeleton key={i} className="h-24" />)}
        </div>
        <Skeleton className="h-64" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <h1 className="text-xl sm:text-2xl font-bold">Cobrança Recorrente</h1>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={() => {
            supabase.functions.invoke("billing-cron").then(({ error }) => {
              if (error) { toast.error("Erro: " + error.message); return; }
              toast.success("Ciclo de cobrança executado!");
              invalidateAll();
            });
          }}>
            <Zap size={14} className="mr-1" /> Executar Cobrança
          </Button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        <Card className="border-green-500/30 bg-green-500/5">
          <CardContent className="p-4 flex items-center gap-3">
            <TrendingUp className="text-green-500 shrink-0" size={20} />
            <div>
              <p className="text-xl font-bold">R$ {totalMRR.toFixed(0)}</p>
              <p className="text-xs text-muted-foreground">MRR</p>
            </div>
          </CardContent>
        </Card>
        <Card className="border-destructive/30 bg-destructive/5 cursor-pointer" onClick={() => setFilter("overdue")}>
          <CardContent className="p-4 flex items-center gap-3">
            <AlertTriangle className="text-destructive shrink-0" size={20} />
            <div>
              <p className="text-xl font-bold">{overdueCount}</p>
              <p className="text-xs text-muted-foreground">Em atraso</p>
            </div>
          </CardContent>
        </Card>
        <Card className="border-yellow-500/30 bg-yellow-500/5 cursor-pointer" onClick={() => setFilter("retrying")}>
          <CardContent className="p-4 flex items-center gap-3">
            <RotateCcw className="text-yellow-500 shrink-0" size={20} />
            <div>
              <p className="text-xl font-bold">{retryingCount}</p>
              <p className="text-xs text-muted-foreground">Retentativas</p>
            </div>
          </CardContent>
        </Card>
        <Card className="border-red-800/30 bg-red-800/5 cursor-pointer" onClick={() => setFilter("blocked")}>
          <CardContent className="p-4 flex items-center gap-3">
            <Ban className="text-red-800 shrink-0" size={20} />
            <div>
              <p className="text-xl font-bold">{blockedCount}</p>
              <p className="text-xs text-muted-foreground">Bloqueados</p>
            </div>
          </CardContent>
        </Card>
        <Card className="border-blue-500/30 bg-blue-500/5 cursor-pointer" onClick={() => setFilter("card")}>
          <CardContent className="p-4 flex items-center gap-3">
            <CreditCard className="text-blue-500 shrink-0" size={20} />
            <div>
              <p className="text-xl font-bold">{cardCount}</p>
              <p className="text-xs text-muted-foreground">Cartão Auto</p>
            </div>
          </CardContent>
        </Card>
        <Card className="border-primary/30 bg-primary/5">
          <CardContent className="p-4 flex items-center gap-3">
            <Receipt className="text-primary shrink-0" size={20} />
            <div>
              <p className="text-xl font-bold">{recoveryRate}%</p>
              <p className="text-xs text-muted-foreground">Recovery</p>
            </div>
          </CardContent>
        </Card>
      </div>

      {latestSnapshot && (
        <Card className="bg-muted/30">
          <CardContent className="p-3 flex items-center gap-4 flex-wrap text-xs text-muted-foreground">
            <span className="inline-flex items-center gap-1"><Camera className="h-3.5 w-3.5" /> {format(new Date(latestSnapshot.snapshot_date), "dd/MM/yyyy")}</span>
            <span>MRR: R$ {Number(latestSnapshot.mrr).toFixed(0)}</span>
            <span>Ativos: {latestSnapshot.active_tenants}</span>
            <span>Churn: {latestSnapshot.churn_count}</span>
          </CardContent>
        </Card>
      )}

      <Tabs defaultValue="tenants">
        <TabsList>
          <TabsTrigger value="tenants">Tenants</TabsTrigger>
          <TabsTrigger value="invoices">Faturas ({(invoices || []).length})</TabsTrigger>
        </TabsList>

        <TabsContent value="tenants" className="space-y-4">
          <div className="flex items-center gap-3">
            <Select value={filter} onValueChange={setFilter}>
              <SelectTrigger className="w-48"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todos</SelectItem>
                <SelectItem value="overdue">Em Atraso</SelectItem>
                <SelectItem value="trial_ending">Trial Acabando</SelectItem>
                <SelectItem value="retrying">Com Retentativa</SelectItem>
                <SelectItem value="blocked">Bloqueados</SelectItem>
                <SelectItem value="card">Com Cartão</SelectItem>
              </SelectContent>
            </Select>
            {filter !== "all" && <Button variant="ghost" size="sm" onClick={() => setFilter("all")}>Limpar</Button>}
          </div>

          <Card>
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Tenant</TableHead>
                    <TableHead>Plano</TableHead>
                    <TableHead>Valor</TableHead>
                    <TableHead>Método</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Últ. Fatura</TableHead>
                    <TableHead>Retry</TableHead>
                    <TableHead className="text-right">Ações</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filtered.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={8} className="text-center py-8 text-muted-foreground">Nenhum tenant.</TableCell>
                    </TableRow>
                  ) : (
                    filtered.map((t: any) => (
                      <TableRow key={t.id}>
                        <TableCell className="font-medium">{t.name}</TableCell>
                        <TableCell>{t.plans?.name || t.plan}</TableCell>
                        <TableCell>
                          {t.billingAmount > 0 ? `R$ ${t.billingAmount.toFixed(2)}` : "—"}
                        </TableCell>
                        <TableCell>
                          {t.hasCard ? (
                            <Badge variant="secondary" className="text-[10px]">
                              <CreditCard size={10} className="mr-0.5" />
                              {t.paymentMethod?.card_brand || "Cartão"} •{t.paymentMethod?.card_last_four || ""}
                            </Badge>
                          ) : (
                            <Badge variant="outline" className="text-[10px]">
                              <QrCode size={10} className="mr-0.5" /> PIX
                            </Badge>
                          )}
                        </TableCell>
                        <TableCell>
                          <Badge variant={
                            t.status === "active" ? "default" :
                            t.status === "trial" ? "secondary" :
                            t.status === "blocked" ? "destructive" : "outline"
                          }>
                            {t.status === "past_due" ? "em atraso" : t.status}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          {t.lastInvoice ? (
                            <div className="flex items-center gap-1">
                              {invoiceStatusBadge(t.lastInvoice.status)}
                              {paymentMethodBadge(t.lastInvoice.payment_method)}
                            </div>
                          ) : "—"}
                        </TableCell>
                        <TableCell>
                          {t.billing?.retry_count > 0 ? (
                            <Badge variant="outline" className="text-yellow-600">
                              {t.billing.retry_count}/{t.billing.max_retries || 3}
                            </Badge>
                          ) : "—"}
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="flex items-center justify-end gap-1 flex-wrap">
                            <Button size="sm" variant="ghost" onClick={() => {
                              setSelectedTenant(t);
                              setTimelineDialogOpen(true);
                            }}>
                              <History size={14} />
                            </Button>
                            <Button size="sm" variant="outline" onClick={() => {
                              setSelectedTenant(t);
                              setPixForm({
                                pix_key: t.billing?.pix_key || masterPixKey || "",
                                amount: String(t.billingAmount || t.plans?.price || ""),
                              });
                              setPixDialogOpen(true);
                            }}>
                              <QrCode size={14} className="mr-1" /> PIX
                            </Button>
                            {(t.isOverdue || t.status === "past_due" || t.status === "blocked") && (
                              <Button size="sm" variant="outline" onClick={() => markAsPaid(t.id)}>
                                <CheckCircle size={14} className="mr-1" /> Pago
                              </Button>
                            )}
                            {t.status === "blocked" ? (
                              <Button size="sm" variant="outline" onClick={() => reactivate(t.id)}>Reativar</Button>
                            ) : t.status !== "blocked" && (
                              <Button size="sm" variant="ghost" className="text-destructive" onClick={() => forceBlock(t.id)}>
                                <Ban size={14} className="mr-1" /> Bloquear
                              </Button>
                            )}
                          </div>
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="invoices" className="space-y-4">
          <div className="flex items-center gap-3">
            <Filter size={14} className="text-muted-foreground" />
            <Select value={invoiceFilter} onValueChange={setInvoiceFilter}>
              <SelectTrigger className="w-48"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todas</SelectItem>
                <SelectItem value="paid">Pagas</SelectItem>
                <SelectItem value="pending">Pendentes</SelectItem>
                <SelectItem value="failed">Falhas</SelectItem>
                <SelectItem value="overdue">Vencidas</SelectItem>
                <SelectItem value="manual_review">Revisão Manual</SelectItem>
              </SelectContent>
            </Select>
            {invoiceFilter !== "all" && <Button variant="ghost" size="sm" onClick={() => setInvoiceFilter("all")}>Limpar</Button>}
          </div>

          <Card>
            <CardHeader>
              <CardTitle className="text-lg flex items-center gap-2">
                <Receipt size={18} /> Faturas ({filteredInvoices.length})
              </CardTitle>
            </CardHeader>
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Data</TableHead>
                    <TableHead>Tenant</TableHead>
                    <TableHead>Valor</TableHead>
                    <TableHead>Método</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Erro</TableHead>
                    <TableHead className="text-right">Ações</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredInvoices.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={7} className="text-center py-8 text-muted-foreground">
                        Nenhuma fatura encontrada.
                      </TableCell>
                    </TableRow>
                  ) : (
                    filteredInvoices.map((inv: any) => {
                      const tenant = (tenants || []).find((t: any) => t.id === inv.barbershop_id);
                      return (
                        <TableRow key={inv.id}>
                          <TableCell className="text-sm">
                            {format(new Date(inv.created_at), "dd/MM/yy HH:mm")}
                          </TableCell>
                          <TableCell className="font-medium">{tenant?.name || "—"}</TableCell>
                          <TableCell>R$ {Number(inv.amount).toFixed(2)}</TableCell>
                          <TableCell>{paymentMethodBadge(inv.payment_method)}</TableCell>
                          <TableCell>{invoiceStatusBadge(inv.status)}</TableCell>
                          <TableCell className="text-xs text-muted-foreground max-w-[200px] truncate">
                            {inv.error_message || "—"}
                          </TableCell>
                          <TableCell className="text-right">
                            {(inv.status === "failed" || inv.status === "overdue") && (
                              <Button size="sm" variant="outline" onClick={() => resendInvoice(inv.id, inv.barbershop_id)}>
                                <RefreshCw size={12} className="mr-1" /> Reenviar
                              </Button>
                            )}
                            {(inv.status === "pending" || inv.status === "awaiting_payment" || inv.status === "manual_review") && (
                              <Button size="sm" variant="outline" onClick={() => {
                                supabase.rpc("confirm_billing_payment" as any, {
                                  _barbershop_id: inv.barbershop_id,
                                  _invoice_id: inv.id,
                                  _payment_id: "manual_" + Date.now(),
                                }).then(({ error }) => {
                                  if (error) { toast.error("Erro: " + error.message); return; }
                                  invalidateAll();
                                  toast.success("Fatura marcada como paga!");
                                });
                              }}>
                                <CheckCircle size={12} className="mr-1" /> Pago
                              </Button>
                            )}
                          </TableCell>
                        </TableRow>
                      );
                    })
                  )}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Timeline Dialog */}
      <Dialog open={timelineDialogOpen} onOpenChange={setTimelineDialogOpen}>
        <DialogContent className="sm:max-w-lg max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <History size={18} /> Timeline — {selectedTenant?.name}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-1">
            {(tenantInvoices || []).length === 0 ? (
              <p className="text-sm text-muted-foreground text-center py-8">Nenhuma fatura registrada.</p>
            ) : (
              (tenantInvoices || []).map((inv: any, idx: number) => {
                const invAttempts = (tenantAttempts || []).filter((a: any) => a.invoice_id === inv.id);
                return (
                  <div key={inv.id}>
                    <div className="flex items-start gap-3 py-3">
                      <div className="mt-1 flex flex-col items-center">
                        <div className={`w-3 h-3 rounded-full ${
                          inv.status === "paid" ? "bg-green-500" :
                          inv.status === "failed" ? "bg-destructive" :
                          inv.status === "manual_review" ? "bg-yellow-500" :
                          inv.status === "pending" ? "bg-yellow-500" : "bg-muted-foreground"
                        }`} />
                        {idx < (tenantInvoices || []).length - 1 && (
                          <div className="w-px h-8 bg-border mt-1" />
                        )}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          {invoiceStatusBadge(inv.status)}
                          {paymentMethodBadge(inv.payment_method)}
                          <span className="text-xs text-muted-foreground">
                            {format(new Date(inv.created_at), "dd/MM/yy HH:mm", { locale: ptBR })}
                          </span>
                        </div>
                        <p className="text-sm mt-1">
                          R$ {Number(inv.amount).toFixed(2)} — Tentativa #{inv.attempt_number}
                        </p>
                        {inv.paid_at && (
                          <p className="text-xs text-green-600 mt-0.5">
                            Pago em {format(new Date(inv.paid_at), "dd/MM/yy HH:mm")}
                          </p>
                        )}
                        {inv.error_message && (
                          <p className="text-xs text-destructive mt-0.5">{inv.error_message}</p>
                        )}
                        {inv.payment_id && (
                          <p className="text-[10px] text-muted-foreground mt-0.5 font-mono truncate">
                            ID: {inv.payment_id}
                          </p>
                        )}

                        {invAttempts.length > 0 && (
                          <div className="mt-2 ml-2 border-l-2 border-muted pl-3 space-y-1">
                            {invAttempts.map((att: any) => (
                              <div key={att.id} className="text-[11px] text-muted-foreground flex items-center gap-2">
                                <div className={`w-1.5 h-1.5 rounded-full ${
                                  att.status === "paid" ? "bg-green-500" :
                                  att.status === "failed" ? "bg-destructive" :
                                  att.status === "fallback" ? "bg-yellow-500" : "bg-yellow-500"
                                }`} />
                                <span>{originLabel(att.origin)}</span>
                                <span>•</span>
                                <span>{att.status}</span>
                                {att.error_message && <span className="text-destructive">— {att.error_message}</span>}
                                <span className="ml-auto">{format(new Date(att.created_at), "HH:mm")}</span>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                      <div className="shrink-0">
                        {(inv.status === "failed" || inv.status === "overdue") && (
                          <Button size="sm" variant="ghost" onClick={() => resendInvoice(inv.id, inv.barbershop_id)}>
                            <RefreshCw size={12} />
                          </Button>
                        )}
                      </div>
                    </div>
                    {idx < (tenantInvoices || []).length - 1 && <Separator />}
                  </div>
                );
              })
            )}
          </div>
        </DialogContent>
      </Dialog>

      {/* PIX Config Dialog */}
      <Dialog open={pixDialogOpen} onOpenChange={setPixDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <QrCode size={18} /> Configurar Cobrança PIX — {selectedTenant?.name}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Chave PIX (copia e cola)</Label>
              <Input
                value={pixForm.pix_key}
                onChange={(e) => setPixForm((p) => ({ ...p, pix_key: e.target.value }))}
                placeholder="email@exemplo.com ou chave aleatória"
              />
              {!selectedTenant?.billing?.pix_key && masterPixKey && pixForm.pix_key === masterPixKey && (
                <p className="text-xs text-muted-foreground flex items-center gap-1"><KeyRound size={12} /> Usando chave PIX master (global)</p>
              )}
            </div>
            <div className="space-y-2">
              <Label>Valor (R$)</Label>
              <Input
                type="number"
                value={pixForm.amount}
                onChange={(e) => setPixForm((p) => ({ ...p, amount: e.target.value }))}
                placeholder="99.90"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setPixDialogOpen(false)}>Cancelar</Button>
            <Button onClick={savePixConfig}>
              <DollarSign size={14} className="mr-1" /> Salvar Cobrança
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default OwnerBillingPage;
