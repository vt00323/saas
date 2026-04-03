import { useState, useEffect, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Search, ChevronLeft, ChevronRight,
  Shield, CreditCard, UserX, UserCheck, Settings, Trash2, FileText,
  AlertTriangle, Lock, Download, Clock
} from "lucide-react";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";

const EVENT_ICONS: Record<string, React.ReactNode> = {
  plan_changed: <Settings className="h-4 w-4" />,
  plan_upgraded: <Settings className="h-4 w-4" />,
  plan_downgraded: <Settings className="h-4 w-4" />,
  tenant_blocked: <UserX className="h-4 w-4" />,
  tenant_unblocked: <UserCheck className="h-4 w-4" />,
  payment_registered: <CreditCard className="h-4 w-4" />,
  trial_extended: <Clock className="h-4 w-4" />,
  tenant_created: <UserCheck className="h-4 w-4" />,
  tenant_canceled: <Trash2 className="h-4 w-4" />,
  account_locked: <Lock className="h-4 w-4" />,
  security_report_sent: <FileText className="h-4 w-4" />,
  account_deletion_requested: <Trash2 className="h-4 w-4" />,
  data_export_requested: <Download className="h-4 w-4" />,
  role_changed: <Shield className="h-4 w-4" />,
  category_created: <Settings className="h-4 w-4" />,
  category_updated: <Settings className="h-4 w-4" />,
  category_deleted: <Trash2 className="h-4 w-4" />,
};

const EVENT_COLORS: Record<string, string> = {
  plan_changed: "border-blue-500 bg-blue-500/10",
  plan_upgraded: "border-emerald-500 bg-emerald-500/10",
  plan_downgraded: "border-amber-500 bg-amber-500/10",
  tenant_blocked: "border-red-500 bg-red-500/10",
  tenant_unblocked: "border-emerald-500 bg-emerald-500/10",
  payment_registered: "border-green-500 bg-green-500/10",
  trial_extended: "border-amber-500 bg-amber-500/10",
  tenant_created: "border-primary bg-primary/10",
  tenant_canceled: "border-red-500 bg-red-500/10",
  account_locked: "border-red-500 bg-red-500/10",
  security_report_sent: "border-blue-500 bg-blue-500/10",
  account_deletion_requested: "border-red-500 bg-red-500/10",
  role_changed: "border-purple-500 bg-purple-500/10",
};

const EVENT_LABELS: Record<string, string> = {
  plan_changed: "Plano Alterado",
  plan_upgraded: "Upgrade de Plano",
  plan_downgraded: "Downgrade de Plano",
  tenant_blocked: "Tenant Bloqueado",
  tenant_unblocked: "Tenant Desbloqueado",
  payment_registered: "Pagamento Registrado",
  trial_extended: "Trial Estendido",
  tenant_created: "Tenant Criado",
  tenant_canceled: "Tenant Cancelado",
  account_locked: "Conta Bloqueada",
  security_report_sent: "Relatório de Segurança",
  account_deletion_requested: "Exclusão Solicitada",
  data_export_requested: "Exportação de Dados",
  role_changed: "Role Alterada",
  category_created: "Categoria Criada",
  category_updated: "Categoria Atualizada",
  category_deleted: "Categoria Removida",
  billing_cron_executed: "Billing Cron",
};

const PERIOD_OPTIONS = [
  { value: "today", label: "Hoje" },
  { value: "7d", label: "Últimos 7 dias" },
  { value: "30d", label: "Últimos 30 dias" },
  { value: "all", label: "Todos" },
];

const PAGE_SIZE = 20;

type AuditEntry = {
  id: string;
  event_type: string;
  description: string;
  actor: string;
  severity: string;
  created_at: string;
  source: "owner_logs" | "security_logs" | "activity_logs";
};

const AuditTrailTab = () => {
  const [entries, setEntries] = useState<AuditEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(0);
  const [search, setSearch] = useState("");
  const [eventFilter, setEventFilter] = useState("all");
  const [periodFilter, setPeriodFilter] = useState("7d");

  const getDateFilter = () => {
    const now = new Date();
    if (periodFilter === "today") {
      return new Date(now.getFullYear(), now.getMonth(), now.getDate()).toISOString();
    }
    if (periodFilter === "7d") {
      return new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000).toISOString();
    }
    if (periodFilter === "30d") {
      return new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000).toISOString();
    }
    return null;
  };

  const fetchEntries = useCallback(async () => {
    setLoading(true);
    const dateFrom = getDateFilter();
    const from = page * PAGE_SIZE;

    // Fetch from owner_logs
    let ownerQuery = supabase
      .from("owner_logs")
      .select("id, event_type, description, actor, severity, created_at", { count: "exact" })
      .order("created_at", { ascending: false });

    if (dateFrom) ownerQuery = ownerQuery.gte("created_at", dateFrom);
    if (eventFilter !== "all") ownerQuery = ownerQuery.eq("event_type", eventFilter);
    if (search.trim()) ownerQuery = ownerQuery.ilike("description", `%${search.trim()}%`);
    ownerQuery = ownerQuery.range(from, from + PAGE_SIZE - 1);

    const { data: ownerData, count: ownerCount } = await ownerQuery;

    const mapped: AuditEntry[] = (ownerData || []).map((d) => ({
      ...d,
      source: "owner_logs" as const,
    }));

    setEntries(mapped);
    setTotal(ownerCount || 0);
    setLoading(false);
  }, [page, search, eventFilter, periodFilter]);

  useEffect(() => {
    fetchEntries();
  }, [fetchEntries]);

  useEffect(() => {
    const interval = setInterval(fetchEntries, 30000);
    return () => clearInterval(interval);
  }, [fetchEntries]);

  useEffect(() => {
    setPage(0);
  }, [search, eventFilter, periodFilter]);

  const totalPages = Math.ceil(total / PAGE_SIZE);

  return (
    <div className="space-y-4">
      {/* Filters */}
      <Card>
        <CardContent className="p-4">
          <div className="flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Buscar na descrição..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-9"
              />
            </div>
            <Select value={eventFilter} onValueChange={setEventFilter}>
              <SelectTrigger className="w-full sm:w-48">
                <SelectValue placeholder="Tipo de evento" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todos os eventos</SelectItem>
                {Object.entries(EVENT_LABELS).map(([k, v]) => (
                  <SelectItem key={k} value={k}>{v}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={periodFilter} onValueChange={setPeriodFilter}>
              <SelectTrigger className="w-full sm:w-40">
                <SelectValue placeholder="Período" />
              </SelectTrigger>
              <SelectContent>
                {PERIOD_OPTIONS.map((o) => (
                  <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      {/* Timeline */}
      <Card>
        <CardContent className="p-4">
          {loading ? (
            <div className="space-y-4">
              {Array.from({ length: 5 }).map((_, i) => (
                <Skeleton key={i} className="h-16 w-full" />
              ))}
            </div>
          ) : entries.length === 0 ? (
            <p className="text-sm text-muted-foreground text-center py-8">
              Nenhum evento encontrado para os filtros selecionados.
            </p>
          ) : (
            <div className="relative">
              {/* Vertical line */}
              <div className="absolute left-5 top-0 bottom-0 w-px bg-border" />

              <div className="space-y-1">
                {entries.map((entry, idx) => {
                  const colorClass = EVENT_COLORS[entry.event_type] || "border-muted bg-muted/50";
                  const icon = EVENT_ICONS[entry.event_type] || <AlertTriangle className="h-4 w-4" />;
                  const label = EVENT_LABELS[entry.event_type] || entry.event_type;

                  return (
                    <div key={entry.id} className="relative flex items-start gap-4 pl-2">
                      {/* Icon circle */}
                      <div
                        className={`z-10 flex items-center justify-center h-8 w-8 rounded-full border-2 shrink-0 ${colorClass}`}
                      >
                        {icon}
                      </div>

                      {/* Content */}
                      <div className="flex-1 pb-4">
                        <div className="flex items-center gap-2 flex-wrap">
                          <Badge
                            variant="outline"
                            className={`text-[10px] ${
                              entry.severity === "critical"
                                ? "bg-red-500/10 text-red-500 border-red-500/20"
                                : entry.severity === "warning"
                                ? "bg-amber-500/10 text-amber-500 border-amber-500/20"
                                : "bg-muted text-muted-foreground"
                            }`}
                          >
                            {entry.severity}
                          </Badge>
                          <span className="text-sm font-medium">{label}</span>
                          <span className="text-xs text-muted-foreground">
                            {format(new Date(entry.created_at), "dd/MM/yyyy HH:mm", { locale: ptBR })}
                          </span>
                        </div>
                        <p className="text-sm text-muted-foreground mt-0.5">{entry.description}</p>
                        <p className="text-xs text-muted-foreground capitalize">por: {entry.actor}</p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="flex items-center justify-between pt-4 border-t border-border mt-4">
              <p className="text-sm text-muted-foreground">
                {total} evento(s) — Página {page + 1} de {totalPages}
              </p>
              <div className="flex gap-1">
                <Button variant="outline" size="sm" disabled={page === 0} onClick={() => setPage((p) => p - 1)}>
                  <ChevronLeft className="h-4 w-4" />
                </Button>
                <Button variant="outline" size="sm" disabled={page >= totalPages - 1} onClick={() => setPage((p) => p + 1)}>
                  <ChevronRight className="h-4 w-4" />
                </Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
};

export default AuditTrailTab;
