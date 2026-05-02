import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "sonner";
import {
  AlertTriangle, Clock, CheckCircle, Ban, Unlock, Search,
  DollarSign, Building2, CalendarDays, RefreshCw, History, ShieldCheck
} from "lucide-react";
import { format, differenceInDays } from "date-fns";
import { ptBR } from "date-fns/locale";
import { Input } from "@/components/ui/input";

const OwnerPendingPaymentsPage = () => {
  const queryClient = useQueryClient();
  const [filter, setFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [releaseDialog, setReleaseDialog] = useState(false);
  const [selectedTenant, setSelectedTenant] = useState<any>(null);
  const [releaseNotes, setReleaseNotes] = useState("");
  const [loading, setLoading] = useState(false);

  const invalidateAll = () => {
    queryClient.invalidateQueries({ queryKey: ["owner-pending-payments"] });
    queryClient.invalidateQueries({ queryKey: ["owner-release-logs"] });
  };

  const { data: tenants, isLoading } = useQuery({
    queryKey: ["owner-pending-payments"],
    queryFn: async () => {
      // Get all barbershops
      const { data: shops, error } = await supabase
        .from("barbershops")
        .select("*, plans(name, price)")
        .is("deleted_at", null)
        .order("name");
      if (error) throw error;

      // Get subscriptions
      const { data: subs } = await supabase.from("billing_subscriptions").select("*");
      const subsMap = new Map((subs || []).map((s: any) => [s.barbershop_id, s]));

      // Get pending/overdue invoices
      const { data: invoices } = await supabase
        .from("billing_invoices")
        .select("*")
        .in("status", ["pending", "overdue", "failed", "awaiting_payment"])
        .order("created_at", { ascending: false });

      const invoicesByShop = new Map<string, any[]>();
      (invoices || []).forEach((inv: any) => {
        const list = invoicesByShop.get(inv.barbershop_id) || [];
        list.push(inv);
        invoicesByShop.set(inv.barbershop_id, list);
      });

      // Get admin users for each barbershop
      const { data: userLinks } = await supabase
        .from("user_barbershops")
        .select("barbershop_id, user_id, role")
        .in("role", ["admin", "owner"]);

      const adminsByShop = new Map<string, string[]>();
      (userLinks || []).forEach((link: any) => {
        const list = adminsByShop.get(link.barbershop_id) || [];
        list.push(link.user_id);
        adminsByShop.set(link.barbershop_id, list);
      });

      const adminIds = [...new Set((userLinks || []).map((l: any) => l.user_id))];
      let profilesMap = new Map<string, any>();
      if (adminIds.length > 0) {
        const { data: profiles } = await supabase
          .from("profiles")
          .select("user_id, full_name, phone")
          .in("user_id", adminIds);
        (profiles || []).forEach((p: any) => {
          profilesMap.set(p.user_id, p);
        });
      }

      const now = new Date();

      return (shops || [])
        .map((shop: any) => {
          const sub = subsMap.get(shop.id);
          const pendingInvoices = invoicesByShop.get(shop.id) || [];
          const adminUserIds = adminsByShop.get(shop.id) || [];
          const admins = adminUserIds.map((uid: string) => profilesMap.get(uid)).filter(Boolean);
          const trialEnd = shop.trial_ends_at ? new Date(shop.trial_ends_at) : null;
          const trialExpired = trialEnd && trialEnd < now;
          const isBlocked = shop.status === "blocked" || !shop.is_active;
          const isPastDue = shop.status === "past_due";
          const hasPendingInvoices = pendingInvoices.length > 0;
          const totalPending = pendingInvoices.reduce((acc: number, inv: any) => acc + Number(inv.amount || 0), 0);
          const oldestPending = pendingInvoices[pendingInvoices.length - 1];
          const daysPending = oldestPending ? differenceInDays(now, new Date(oldestPending.created_at)) : 0;

          return {
            ...shop,
            subscription: sub,
            pendingInvoices,
            admins,
            trialExpired,
            isBlocked,
            isPastDue,
            hasPendingInvoices,
            totalPending,
            daysPending,
            needsAttention: isBlocked || isPastDue || (trialExpired && shop.status === "trial") || hasPendingInvoices,
          };
        })
        .filter((t: any) => t.needsAttention);
    },
    refetchInterval: 30000,
  });

  // Query recent release/block logs
  const { data: releaseLogs } = useQuery({
    queryKey: ["owner-release-logs"],
    queryFn: async () => {
      const { data } = await supabase
        .from("owner_logs")
        .select("*")
        .in("event_type", [
          "manual_access_release",
          "manual_block",
          "billing_payment_confirmed",
          "plan_downgrade_applied",
          "trial_expired",
        ])
        .order("created_at", { ascending: false })
        .limit(20);
      return data || [];
    },
  });

  const releaseAccess = async () => {
    if (!selectedTenant) return;
    setLoading(true);
    try {
      // Find the most recent pending invoice to approve
      const pendingInvoice = selectedTenant.pendingInvoices[0];
      
      if (pendingInvoice) {
        // Approve via Edge Function for better consistency
        const { error: invokeError } = await supabase.functions.invoke("saas-payment", {
          body: {
            action: "owner_approve_payment",
            barbershop_id: selectedTenant.id,
            invoice_id: pendingInvoice.id,
            notes: releaseNotes || "Liberação manual pelo owner",
          },
        });
        
        if (invokeError) throw new Error(invokeError.message);
      } else {
        // Fallback: Just reactivate if no invoice found (shouldn't happen often)
        const { error: updateError } = await supabase
          .from("barbershops")
          .update({ status: "active", is_active: true })
          .eq("id", selectedTenant.id);

        if (updateError) throw updateError;
        
        // Log action manually since edge function wasn't called
        await supabase.from("owner_logs").insert({
          event_type: "manual_access_release",
          description: `Acesso liberado manualmente para ${selectedTenant.name}`,
          barbershop_id: selectedTenant.id,
          severity: "warning",
          actor: "owner",
          actor_id: (await supabase.auth.getUser()).data.user?.id,
          metadata: {
            reason: releaseNotes || "Liberação manual (sem fatura encontrada)",
            previous_status: selectedTenant.status,
          },
        });
      }

      toast.success(`Acesso liberado para ${selectedTenant.name}!`);
      setReleaseDialog(false);
      setReleaseNotes("");
      setSelectedTenant(null);
      invalidateAll();
    } catch (err: any) {
      toast.error("Erro ao liberar acesso: " + err.message);
    } finally {
      setLoading(false);
    }
  };

  const forceBlock = async (tenant: any) => {
    const { error } = await supabase
      .from("barbershops")
      .update({ status: "blocked", is_active: false })
      .eq("id", tenant.id);

    if (error) {
      toast.error("Erro: " + error.message);
      return;
    }

    await supabase.from("owner_logs").insert({
      event_type: "manual_block",
      description: `Acesso bloqueado manualmente para ${tenant.name}`,
      barbershop_id: tenant.id,
      severity: "critical",
      actor: "owner",
      actor_id: (await supabase.auth.getUser()).data.user?.id,
      metadata: { pending_amount: tenant.totalPending },
    });

    toast.success(`${tenant.name} bloqueado!`);
    invalidateAll();
  };

  const filtered = (tenants || []).filter((t: any) => {
    const matchesSearch = !search || t.name.toLowerCase().includes(search.toLowerCase());
    if (filter === "blocked") return t.isBlocked && matchesSearch;
    if (filter === "past_due") return t.isPastDue && matchesSearch;
    if (filter === "trial_expired") return t.trialExpired && matchesSearch;
    if (filter === "pending_invoices") return t.hasPendingInvoices && !t.isBlocked && matchesSearch;
    return matchesSearch;
  });

  const blockedCount = (tenants || []).filter((t: any) => t.isBlocked).length;
  const pastDueCount = (tenants || []).filter((t: any) => t.isPastDue).length;
  const trialExpiredCount = (tenants || []).filter((t: any) => t.trialExpired).length;
  const pendingInvoiceCount = (tenants || []).filter((t: any) => t.hasPendingInvoices).length;
  const totalPendingAmount = (tenants || []).reduce((acc: number, t: any) => acc + t.totalPending, 0);

  const statusBadge = (tenant: any) => {
    if (tenant.isBlocked) return <Badge variant="destructive">Bloqueado</Badge>;
    if (tenant.isPastDue) return <Badge variant="destructive">Inadimplente</Badge>;
    if (tenant.trialExpired) return <Badge className="bg-yellow-500/20 text-yellow-600 border-yellow-500/30">Trial Expirado</Badge>;
    if (tenant.hasPendingInvoices) return <Badge variant="secondary">Fatura Pendente</Badge>;
    return <Badge variant="outline">{tenant.status}</Badge>;
  };

  if (isLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-8 w-64" />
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
        <div>
          <h1 className="text-xl sm:text-2xl font-bold flex items-center gap-2">
            <AlertTriangle className="text-destructive" size={24} />
            Pendências de Pagamento
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            Gerencie tenants com pagamentos pendentes e libere acessos manualmente
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={invalidateAll}>
          <RefreshCw size={14} className="mr-1" /> Atualizar
        </Button>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <Card className="border-destructive/30 bg-destructive/5 cursor-pointer" onClick={() => setFilter("blocked")}>
          <CardContent className="p-4 flex items-center gap-3">
            <Ban className="text-destructive shrink-0" size={20} />
            <div>
              <p className="text-xl font-bold">{blockedCount}</p>
              <p className="text-xs text-muted-foreground">Bloqueados</p>
            </div>
          </CardContent>
        </Card>
        <Card className="border-orange-500/30 bg-orange-500/5 cursor-pointer" onClick={() => setFilter("past_due")}>
          <CardContent className="p-4 flex items-center gap-3">
            <Clock className="text-orange-500 shrink-0" size={20} />
            <div>
              <p className="text-xl font-bold">{pastDueCount}</p>
              <p className="text-xs text-muted-foreground">Inadimplentes</p>
            </div>
          </CardContent>
        </Card>
        <Card className="border-yellow-500/30 bg-yellow-500/5 cursor-pointer" onClick={() => setFilter("trial_expired")}>
          <CardContent className="p-4 flex items-center gap-3">
            <CalendarDays className="text-yellow-500 shrink-0" size={20} />
            <div>
              <p className="text-xl font-bold">{trialExpiredCount}</p>
              <p className="text-xs text-muted-foreground">Trial Expirado</p>
            </div>
          </CardContent>
        </Card>
        <Card className="border-primary/30 bg-primary/5">
          <CardContent className="p-4 flex items-center gap-3">
            <DollarSign className="text-primary shrink-0" size={20} />
            <div>
              <p className="text-xl font-bold">R$ {totalPendingAmount.toFixed(0)}</p>
              <p className="text-xs text-muted-foreground">Total Pendente</p>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center gap-3">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" size={16} />
          <Input
            placeholder="Buscar por nome..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9"
          />
        </div>
        <Select value={filter} onValueChange={setFilter}>
          <SelectTrigger className="w-48"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Todos Pendentes</SelectItem>
            <SelectItem value="blocked">Bloqueados</SelectItem>
            <SelectItem value="past_due">Inadimplentes</SelectItem>
            <SelectItem value="trial_expired">Trial Expirado</SelectItem>
            <SelectItem value="pending_invoices">Fatura Pendente</SelectItem>
          </SelectContent>
        </Select>
        {filter !== "all" && <Button variant="ghost" size="sm" onClick={() => setFilter("all")}>Limpar</Button>}
      </div>

      {/* Table */}
      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Tenant</TableHead>
                <TableHead>Responsável</TableHead>
                <TableHead>Plano</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Faturas Pendentes</TableHead>
                <TableHead>Valor Total</TableHead>
                <TableHead>Dias Pendente</TableHead>
                <TableHead className="text-right">Ações</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={8} className="text-center py-12 text-muted-foreground">
                    <CheckCircle className="mx-auto mb-2 text-green-500" size={32} />
                    <p className="font-medium">Nenhum tenant com pendência!</p>
                    <p className="text-xs">Todos os pagamentos estão em dia.</p>
                  </TableCell>
                </TableRow>
              ) : (
                filtered.map((t: any) => (
                  <TableRow key={t.id}>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <Building2 size={16} className="text-muted-foreground shrink-0" />
                        <div>
                          <p className="font-medium text-sm">{t.name}</p>
                          <p className="text-xs text-muted-foreground">{t.slug}</p>
                        </div>
                      </div>
                    </TableCell>
                    <TableCell>
                      {t.admins.length > 0 ? (
                        <div>
                          <p className="text-sm">{t.admins[0].full_name}</p>
                          {t.admins[0].phone && (
                            <p className="text-xs text-muted-foreground">{t.admins[0].phone}</p>
                          )}
                        </div>
                      ) : (
                        <span className="text-xs text-muted-foreground">—</span>
                      )}
                    </TableCell>
                    <TableCell>
                      <span className="text-sm">{t.plans?.name || t.plan}</span>
                    </TableCell>
                    <TableCell>{statusBadge(t)}</TableCell>
                    <TableCell>
                      <Badge variant="outline" className="text-xs">
                        {t.pendingInvoices.length} fatura(s)
                      </Badge>
                    </TableCell>
                    <TableCell>
                      {t.totalPending > 0 ? (
                        <span className="text-sm font-semibold text-destructive">
                          R$ {t.totalPending.toFixed(2)}
                        </span>
                      ) : (
                        <span className="text-xs text-muted-foreground">—</span>
                      )}
                    </TableCell>
                    <TableCell>
                      {t.daysPending > 0 ? (
                        <Badge
                          variant={t.daysPending > 15 ? "destructive" : "secondary"}
                          className="text-xs"
                        >
                          {t.daysPending}d
                        </Badge>
                      ) : (
                        <span className="text-xs text-muted-foreground">—</span>
                      )}
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex items-center gap-1 justify-end">
                        {t.isBlocked || !t.is_active ? (
                          <Button
                            size="sm"
                            className="gap-1"
                            onClick={() => {
                              setSelectedTenant(t);
                              setReleaseDialog(true);
                            }}
                          >
                            <Unlock size={14} />
                            Liberar
                          </Button>
                        ) : (
                          <>
                            <Button
                              size="sm"
                              variant="outline"
                              className="gap-1"
                              onClick={() => {
                                setSelectedTenant(t);
                                setReleaseDialog(true);
                              }}
                            >
                              <CheckCircle size={14} />
                              Confirmar
                            </Button>
                            <Button
                              size="sm"
                              variant="destructive"
                              className="gap-1"
                              onClick={() => forceBlock(t)}
                            >
                              <Ban size={14} />
                              Bloquear
                            </Button>
                          </>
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

      {/* Release/Activity Log */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base flex items-center gap-2">
            <History size={18} className="text-primary" />
            Histórico de Liberações e Bloqueios
          </CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          {(!releaseLogs || releaseLogs.length === 0) ? (
            <div className="text-center py-8 text-muted-foreground text-sm">
              Nenhuma ação registrada ainda.
            </div>
          ) : (
            <div className="divide-y divide-border">
              {releaseLogs.map((log: any) => {
                const isRelease = log.event_type === "manual_access_release" || log.event_type === "billing_payment_confirmed";
                const isBlock = log.event_type === "manual_block" || log.event_type === "trial_expired";
                const meta = log.metadata || {};

                return (
                  <div key={log.id} className="px-4 py-3 flex items-start gap-3">
                    <div className={`mt-0.5 rounded-full p-1.5 shrink-0 ${
                      isRelease
                        ? "bg-green-500/10 text-green-600"
                        : isBlock
                          ? "bg-destructive/10 text-destructive"
                          : "bg-muted text-muted-foreground"
                    }`}>
                      {isRelease ? <ShieldCheck size={14} /> : isBlock ? <Ban size={14} /> : <Clock size={14} />}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium">{log.description}</p>
                      <div className="flex flex-wrap items-center gap-2 mt-1">
                        <span className="text-xs text-muted-foreground">
                          {format(new Date(log.created_at), "dd/MM/yyyy HH:mm", { locale: ptBR })}
                        </span>
                        {log.event_type === "manual_access_release" && (
                          <Badge variant="default" className="text-[10px]">Liberado</Badge>
                        )}
                        {log.event_type === "billing_payment_confirmed" && (
                          <Badge variant="default" className="text-[10px]">Pago via PIX</Badge>
                        )}
                        {log.event_type === "manual_block" && (
                          <Badge variant="destructive" className="text-[10px]">Bloqueado</Badge>
                        )}
                        {log.event_type === "trial_expired" && (
                          <Badge className="bg-yellow-500/20 text-yellow-600 border-yellow-500/30 text-[10px]">Trial Expirado</Badge>
                        )}
                        {log.event_type === "plan_downgrade_applied" && (
                          <Badge variant="secondary" className="text-[10px]">Downgrade</Badge>
                        )}
                        {meta.reason && (
                          <span className="text-xs text-muted-foreground italic">— {meta.reason}</span>
                        )}
                        {meta.pending_amount > 0 && (
                          <span className="text-xs text-destructive">R$ {Number(meta.pending_amount).toFixed(2)} pendente</span>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Release Dialog */}
      <Dialog open={releaseDialog} onOpenChange={setReleaseDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Unlock size={20} className="text-primary" />
              Liberar Acesso — {selectedTenant?.name}
            </DialogTitle>
            <DialogDescription>
              Ao liberar o acesso, o tenant poderá usar o sistema normalmente mesmo com faturas pendentes.
            </DialogDescription>
          </DialogHeader>

          {selectedTenant && (
            <div className="space-y-4">
              <div className="bg-muted/50 rounded-lg p-4 space-y-2 text-sm">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Status atual:</span>
                  <span className="font-medium">{selectedTenant.status}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Plano:</span>
                  <span>{selectedTenant.plans?.name || selectedTenant.plan}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Faturas pendentes:</span>
                  <span className="font-semibold text-destructive">
                    {selectedTenant.pendingInvoices.length} (R$ {selectedTenant.totalPending.toFixed(2)})
                  </span>
                </div>
                {selectedTenant.admins.length > 0 && (
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Responsável:</span>
                    <span>{selectedTenant.admins[0].full_name}</span>
                  </div>
                )}
              </div>

              <div>
                <label className="text-sm font-medium mb-1.5 block">
                  Observação (opcional)
                </label>
                <Textarea
                  placeholder="Ex: Pagamento confirmado via transferência, aguardando compensação..."
                  value={releaseNotes}
                  onChange={(e) => setReleaseNotes(e.target.value)}
                  rows={3}
                />
              </div>
            </div>
          )}

          <DialogFooter>
            <Button variant="outline" onClick={() => setReleaseDialog(false)}>
              Cancelar
            </Button>
            <Button onClick={releaseAccess} disabled={loading} className="gap-1">
              {loading ? <RefreshCw size={14} className="animate-spin" /> : <Unlock size={14} />}
              Confirmar Liberação
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default OwnerPendingPaymentsPage;
