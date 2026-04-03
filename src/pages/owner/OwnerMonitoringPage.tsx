import { useState, useEffect, useCallback } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Activity, AlertTriangle, Shield, ShieldAlert, Clock, Server,
  TrendingUp, Users, Ban, Eye, FileText, Search, ChevronLeft, ChevronRight,
  Lock, Globe, ShieldCheck, Fingerprint, History
} from "lucide-react";
import AuditTrailTab from "@/components/owner/AuditTrailTab";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";

type HealthStats = {
  requests_24h: number;
  errors_24h: number;
  error_rate: number;
  avg_response_ms: number;
  high_risk_users: number;
  blocked_users: number;
  fraud_events_24h: number;
};

type SecurityCenterStats = {
  failed_logins_24h: number;
  new_ip_logins_24h: number;
  new_device_logins_24h: number;
  blocked_users: number;
  critical_actions_24h: number;
  fraud_events_24h: number;
  locked_accounts_24h: number;
};

// Logs constants
const EVENT_LABELS: Record<string, string> = {
  plan_changed: "Plano Alterado",
  plan_upgraded: "Upgrade",
  plan_downgraded: "Downgrade",
  tenant_blocked: "Bloqueado",
  tenant_unblocked: "Desbloqueado",
  payment_registered: "Pagamento",
  trial_extended: "Trial Estendido",
  tenant_created: "Tenant Criado",
  tenant_canceled: "Cancelado",
  billing_cron_executed: "Billing Cron",
  account_locked: "Conta Bloqueada",
};

const EVENT_COLORS: Record<string, string> = {
  plan_changed: "bg-blue-500/20 text-blue-400",
  plan_upgraded: "bg-emerald-500/20 text-emerald-400",
  plan_downgraded: "bg-amber-500/20 text-amber-400",
  tenant_blocked: "bg-red-500/20 text-red-400",
  tenant_unblocked: "bg-emerald-500/20 text-emerald-400",
  payment_registered: "bg-green-500/20 text-green-400",
  trial_extended: "bg-amber-500/20 text-amber-400",
  tenant_created: "bg-primary/20 text-primary",
  tenant_canceled: "bg-red-500/20 text-red-400",
  billing_cron_executed: "bg-muted text-muted-foreground",
  account_locked: "bg-red-500/20 text-red-400",
};

const SEVERITY_BADGE: Record<string, string> = {
  info: "bg-muted text-muted-foreground",
  warning: "bg-amber-500/20 text-amber-400 border-amber-500/30",
  critical: "bg-red-500/20 text-red-400 border-red-500/30",
};

const PAGE_SIZE = 20;

type LogEntry = {
  id: string;
  barbershop_id: string | null;
  event_type: string;
  description: string;
  actor: string;
  actor_id: string | null;
  severity: string;
  created_at: string;
  metadata: Record<string, unknown>;
};

type Barbershop = { id: string; name: string };

const OwnerMonitoringPage = () => {
  const [tab, setTab] = useState("security");

  // SECURITY LAYER 8: Security center stats
  const { data: securityStats } = useQuery({
    queryKey: ["security-center-stats"],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("get_security_center_stats" as any);
      if (error) throw error;
      return data as SecurityCenterStats;
    },
    refetchInterval: 15000,
  });

  // Recent failed logins
  const { data: failedLogins } = useQuery({
    queryKey: ["failed-logins-24h"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("security_logs")
        .select("*")
        .eq("action", "login_failed")
        .order("created_at", { ascending: false })
        .limit(30);
      if (error) throw error;
      return data;
    },
    refetchInterval: 15000,
  });

  // New IP logins
  const { data: newIpLogins } = useQuery({
    queryKey: ["new-ip-logins"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("security_logs")
        .select("*")
        .eq("action", "new_ip_login")
        .order("created_at", { ascending: false })
        .limit(30);
      if (error) throw error;
      return data;
    },
    refetchInterval: 15000,
  });

  // New device logins
  const { data: newDeviceLogins } = useQuery({
    queryKey: ["new-device-logins"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("security_logs")
        .select("*")
        .eq("action", "new_device_login")
        .order("created_at", { ascending: false })
        .limit(30);
      if (error) throw error;
      return data;
    },
    refetchInterval: 15000,
  });

  // Health stats
  const { data: healthStats } = useQuery({
    queryKey: ["system-health"],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("get_system_health_stats" as any);
      if (error) throw error;
      return data as HealthStats;
    },
    refetchInterval: 30000,
  });

  const { data: recentFraud } = useQuery({
    queryKey: ["recent-fraud-events"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("fraud_events")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(20);
      if (error) throw error;
      return data;
    },
    refetchInterval: 15000,
  });

  const { data: suspiciousUsers } = useQuery({
    queryKey: ["suspicious-users"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("profiles")
        .select("user_id, full_name, phone, risk_score, risk_level")
        .in("risk_level", ["medium", "high", "blocked"])
        .order("risk_score", { ascending: false })
        .limit(20);
      if (error) throw error;
      return data;
    },
    refetchInterval: 30000,
  });

  const { data: activeAlerts } = useQuery({
    queryKey: ["active-alerts"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("alerts")
        .select("*")
        .eq("resolved", false)
        .order("created_at", { ascending: false })
        .limit(30);
      if (error) throw error;
      return data;
    },
    refetchInterval: 10000,
  });

  const { data: recentSecurityLogs } = useQuery({
    queryKey: ["recent-security-logs"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("security_logs")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(30);
      if (error) throw error;
      return data;
    },
    refetchInterval: 15000,
  });

  // Logs state
  const [logs, setLogs] = useState<LogEntry[]>([]);
  const [barbershops, setBarbershops] = useState<Barbershop[]>([]);
  const [logsLoading, setLogsLoading] = useState(true);
  const [logsTotal, setLogsTotal] = useState(0);
  const [logsPage, setLogsPage] = useState(0);
  const [eventFilter, setEventFilter] = useState("all");
  const [tenantFilter, setTenantFilter] = useState("all");
  const [severityFilter, setSeverityFilter] = useState("all");
  const [logSearch, setLogSearch] = useState("");

  const fetchLogs = useCallback(async () => {
    setLogsLoading(true);
    let query = supabase
      .from("owner_logs")
      .select("*", { count: "exact" })
      .order("created_at", { ascending: false });

    if (eventFilter !== "all") query = query.eq("event_type", eventFilter);
    if (tenantFilter !== "all") query = query.eq("barbershop_id", tenantFilter);
    if (severityFilter !== "all") query = query.eq("severity", severityFilter);
    if (logSearch.trim()) query = query.ilike("description", `%${logSearch.trim()}%`);

    const from = logsPage * PAGE_SIZE;
    query = query.range(from, from + PAGE_SIZE - 1);

    const { data, count } = await query;
    setLogs((data as LogEntry[]) || []);
    setLogsTotal(count || 0);
    setLogsLoading(false);
  }, [eventFilter, tenantFilter, severityFilter, logSearch, logsPage]);

  useEffect(() => {
    supabase.from("barbershops").select("id, name").order("name").then(({ data }) => {
      setBarbershops((data as Barbershop[]) || []);
    });
  }, []);

  useEffect(() => {
    if (tab === "logs") fetchLogs();
  }, [tab, fetchLogs]);

  useEffect(() => { setLogsPage(0); }, [eventFilter, tenantFilter, severityFilter, logSearch]);

  const getTenantName = (id: string | null) => {
    if (!id) return "—";
    return barbershops.find(b => b.id === id)?.name || id.slice(0, 8);
  };

  const logsTotalPages = Math.ceil(logsTotal / PAGE_SIZE);

  const riskBadge = (level: string) => {
    const variants: Record<string, string> = {
      low: "bg-green-500/10 text-green-600 border-green-500/20",
      medium: "bg-yellow-500/10 text-yellow-600 border-yellow-500/20",
      high: "bg-orange-500/10 text-orange-600 border-orange-500/20",
      blocked: "bg-red-500/10 text-red-600 border-red-500/20",
    };
    return (
      <Badge variant="outline" className={variants[level] || variants.low}>
        {level.toUpperCase()}
      </Badge>
    );
  };

  const stats = healthStats || {
    requests_24h: 0, errors_24h: 0, error_rate: 0,
    avg_response_ms: 0, high_risk_users: 0, blocked_users: 0, fraud_events_24h: 0,
  };

  const secStats = securityStats || {
    failed_logins_24h: 0, new_ip_logins_24h: 0, new_device_logins_24h: 0, blocked_users: 0,
    critical_actions_24h: 0, fraud_events_24h: 0, locked_accounts_24h: 0,
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold flex items-center gap-2">
          <Activity className="h-6 w-6 text-primary" />
          Monitoramento & Segurança
        </h1>
        <p className="text-sm text-muted-foreground mt-1">
          Observabilidade em tempo real e centro de segurança
        </p>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-2 text-muted-foreground mb-1">
              <Server className="h-4 w-4" />
              <span className="text-xs">Requests 24h</span>
            </div>
            <p className="text-2xl font-bold">{stats.requests_24h}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-2 text-muted-foreground mb-1">
              <AlertTriangle className="h-4 w-4" />
              <span className="text-xs">Taxa de Erro</span>
            </div>
            <p className={`text-2xl font-bold ${stats.error_rate > 5 ? "text-destructive" : "text-green-500"}`}>
              {stats.error_rate}%
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-2 text-muted-foreground mb-1">
              <Clock className="h-4 w-4" />
              <span className="text-xs">Tempo Médio</span>
            </div>
            <p className="text-2xl font-bold">{stats.avg_response_ms}ms</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-2 text-muted-foreground mb-1">
              <ShieldAlert className="h-4 w-4" />
              <span className="text-xs">Fraudes 24h</span>
            </div>
            <p className={`text-2xl font-bold ${stats.fraud_events_24h > 0 ? "text-destructive" : "text-green-500"}`}>
              {stats.fraud_events_24h}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Alert Banner */}
      {(stats.blocked_users > 0 || stats.error_rate > 10 || secStats.locked_accounts_24h > 0) && (
        <Card className="border-destructive/30 bg-destructive/5">
          <CardContent className="p-4 flex items-center gap-3">
            <Ban className="h-5 w-5 text-destructive shrink-0" />
            <div>
              <p className="font-medium text-destructive">Alerta de Sistema</p>
              <p className="text-sm text-muted-foreground">
                {stats.blocked_users > 0 && `${stats.blocked_users} usuário(s) bloqueado(s). `}
                {stats.error_rate > 10 && `Taxa de erro acima de 10% (${stats.error_rate}%). `}
                {secStats.locked_accounts_24h > 0 && `${secStats.locked_accounts_24h} conta(s) bloqueada(s) por força bruta nas últimas 24h.`}
              </p>
            </div>
          </CardContent>
        </Card>
      )}

      <Tabs value={tab} onValueChange={setTab}>
        <TabsList className="flex-wrap">
          <TabsTrigger value="security">
            <ShieldCheck className="h-4 w-4 mr-1" /> Centro de Segurança
          </TabsTrigger>
          <TabsTrigger value="overview">
            <Eye className="h-4 w-4 mr-1" /> Visão Geral
          </TabsTrigger>
          <TabsTrigger value="fraud">
            <Shield className="h-4 w-4 mr-1" /> Fraude
          </TabsTrigger>
          <TabsTrigger value="users">
            <Users className="h-4 w-4 mr-1" /> Suspeitos
          </TabsTrigger>
          <TabsTrigger value="alerts">
            <AlertTriangle className="h-4 w-4 mr-1" /> Alertas
            {activeAlerts && activeAlerts.length > 0 && (
              <Badge variant="destructive" className="ml-1 h-5 min-w-5 text-[10px] px-1">{activeAlerts.length}</Badge>
            )}
          </TabsTrigger>
          <TabsTrigger value="logs">
            <FileText className="h-4 w-4 mr-1" /> Logs
          </TabsTrigger>
          <TabsTrigger value="audit">
            <History className="h-4 w-4 mr-1" /> Audit Trail
          </TabsTrigger>
        </TabsList>

        {/* SECURITY CENTER TAB */}
        <TabsContent value="security" className="space-y-4">
          {/* Security KPIs */}
          <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
            <Card className="border-destructive/20">
              <CardContent className="p-4">
                <div className="flex items-center gap-2 text-muted-foreground mb-1">
                  <Lock className="h-4 w-4" />
                  <span className="text-xs">Login Falhos 24h</span>
                </div>
                <p className={`text-2xl font-bold ${secStats.failed_logins_24h > 10 ? "text-destructive" : "text-foreground"}`}>
                  {secStats.failed_logins_24h}
                </p>
              </CardContent>
            </Card>
            <Card className="border-amber-500/20">
              <CardContent className="p-4">
                <div className="flex items-center gap-2 text-muted-foreground mb-1">
                  <Globe className="h-4 w-4" />
                  <span className="text-xs">IPs Novos 24h</span>
                </div>
                <p className={`text-2xl font-bold ${secStats.new_ip_logins_24h > 5 ? "text-amber-500" : "text-foreground"}`}>
                  {secStats.new_ip_logins_24h}
                </p>
              </CardContent>
            </Card>
            <Card className="border-amber-500/20">
              <CardContent className="p-4">
                <div className="flex items-center gap-2 text-muted-foreground mb-1">
                  <Fingerprint className="h-4 w-4" />
                  <span className="text-xs">Dispositivos Novos 24h</span>
                </div>
                <p className={`text-2xl font-bold ${secStats.new_device_logins_24h > 3 ? "text-amber-500" : "text-foreground"}`}>
                  {secStats.new_device_logins_24h}
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4">
                <div className="flex items-center gap-2 text-muted-foreground mb-1">
                  <Ban className="h-4 w-4" />
                  <span className="text-xs">Usuários Bloqueados</span>
                </div>
                <p className={`text-2xl font-bold ${secStats.blocked_users > 0 ? "text-destructive" : "text-green-500"}`}>
                  {secStats.blocked_users}
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4">
                <div className="flex items-center gap-2 text-muted-foreground mb-1">
                  <ShieldAlert className="h-4 w-4" />
                  <span className="text-xs">Ações Críticas 24h</span>
                </div>
                <p className="text-2xl font-bold">{secStats.critical_actions_24h}</p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4">
                <div className="flex items-center gap-2 text-muted-foreground mb-1">
                  <Fingerprint className="h-4 w-4" />
                  <span className="text-xs">Fraudes 24h</span>
                </div>
                <p className={`text-2xl font-bold ${secStats.fraud_events_24h > 0 ? "text-destructive" : "text-green-500"}`}>
                  {secStats.fraud_events_24h}
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4">
                <div className="flex items-center gap-2 text-muted-foreground mb-1">
                  <Lock className="h-4 w-4" />
                  <span className="text-xs">Contas Travadas 24h</span>
                </div>
                <p className={`text-2xl font-bold ${secStats.locked_accounts_24h > 0 ? "text-destructive" : "text-green-500"}`}>
                  {secStats.locked_accounts_24h}
                </p>
              </CardContent>
            </Card>
          </div>

          {/* Failed Logins */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base flex items-center gap-2">
                <Lock className="h-4 w-4 text-destructive" />
                Tentativas de Login com Falha (Últimas 24h)
              </CardTitle>
            </CardHeader>
            <CardContent>
              {!failedLogins?.length ? (
                <p className="text-sm text-muted-foreground">Nenhuma tentativa falha recente.</p>
              ) : (
                <div className="space-y-2 max-h-[300px] overflow-y-auto">
                  {failedLogins.map((log) => {
                    const meta = (log.metadata || {}) as Record<string, unknown>;
                    return (
                      <div key={log.id} className="flex items-start gap-3 p-2 rounded-lg bg-muted/50 text-sm">
                        <Badge variant="outline" className="bg-destructive/10 text-destructive border-destructive/20">
                          falha
                        </Badge>
                        <div className="flex-1 min-w-0">
                          <p className="font-medium truncate">{String(meta.email || "N/A")}</p>
                          <p className="text-xs text-muted-foreground">
                            IP: {log.ip_address || "N/A"}
                          </p>
                        </div>
                        <span className="text-xs text-muted-foreground whitespace-nowrap">
                          {format(new Date(log.created_at), "dd/MM HH:mm", { locale: ptBR })}
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}
            </CardContent>
          </Card>

          {/* New IP Logins */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base flex items-center gap-2">
                <Globe className="h-4 w-4 text-amber-500" />
                Logins de IPs Novos / Suspeitos
              </CardTitle>
            </CardHeader>
            <CardContent>
              {!newIpLogins?.length ? (
                <p className="text-sm text-muted-foreground">Nenhum login de IP novo detectado.</p>
              ) : (
                <div className="space-y-2 max-h-[300px] overflow-y-auto">
                  {newIpLogins.map((log) => {
                    const meta = (log.metadata || {}) as Record<string, unknown>;
                    return (
                      <div key={log.id} className="flex items-start gap-3 p-2 rounded-lg bg-amber-500/5 text-sm">
                        <Badge variant="outline" className="bg-amber-500/10 text-amber-600 border-amber-500/20">
                          novo IP
                        </Badge>
                        <div className="flex-1 min-w-0">
                          <p className="font-medium truncate">{String(meta.email || "N/A")}</p>
                          <p className="text-xs text-muted-foreground">
                            IP: {log.ip_address || String(meta.ip || "N/A")}
                          </p>
                        </div>
                        <span className="text-xs text-muted-foreground whitespace-nowrap">
                          {format(new Date(log.created_at), "dd/MM HH:mm", { locale: ptBR })}
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}
            </CardContent>
          </Card>

          {/* New Device Logins */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base flex items-center gap-2">
                <Fingerprint className="h-4 w-4 text-amber-500" />
                Logins de Dispositivos Novos
              </CardTitle>
            </CardHeader>
            <CardContent>
              {!newDeviceLogins?.length ? (
                <p className="text-sm text-muted-foreground">Nenhum dispositivo novo detectado.</p>
              ) : (
                <div className="space-y-2 max-h-[300px] overflow-y-auto">
                  {newDeviceLogins.map((log) => {
                    const meta = (log.metadata || {}) as Record<string, unknown>;
                    return (
                      <div key={log.id} className="flex items-start gap-3 p-2 rounded-lg bg-amber-500/5 text-sm">
                        <Badge variant="outline" className="bg-amber-500/10 text-amber-600 border-amber-500/20">
                          novo device
                        </Badge>
                        <div className="flex-1 min-w-0">
                          <p className="font-medium truncate">{String(meta.email || "N/A")}</p>
                          <p className="text-xs text-muted-foreground">
                            Fingerprint: {String(meta.device_fingerprint || "N/A").slice(0, 16)}...
                          </p>
                        </div>
                        <span className="text-xs text-muted-foreground whitespace-nowrap">
                          {format(new Date(log.created_at), "dd/MM HH:mm", { locale: ptBR })}
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="overview" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Logs de Segurança Recentes</CardTitle>
            </CardHeader>
            <CardContent>
              {!recentSecurityLogs?.length ? (
                <p className="text-sm text-muted-foreground">Nenhum log recente.</p>
              ) : (
                <div className="space-y-2 max-h-[400px] overflow-y-auto">
                  {recentSecurityLogs.map((log) => (
                    <div key={log.id} className="flex items-start gap-3 p-2 rounded-lg bg-muted/50 text-sm">
                      <Badge variant="outline" className={
                        log.status === "denied" ? "bg-destructive/10 text-destructive border-destructive/20" :
                        log.status === "flagged" ? "bg-amber-500/10 text-amber-600 border-amber-500/20" :
                        "bg-green-500/10 text-green-600 border-green-500/20"
                      }>
                        {log.status}
                      </Badge>
                      <div className="flex-1 min-w-0">
                        <p className="font-medium truncate">{log.action}</p>
                        <p className="text-xs text-muted-foreground">{log.resource}</p>
                      </div>
                      <span className="text-xs text-muted-foreground whitespace-nowrap">
                        {format(new Date(log.created_at), "dd/MM HH:mm", { locale: ptBR })}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="fraud" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Eventos de Fraude Recentes</CardTitle>
            </CardHeader>
            <CardContent>
              {!recentFraud?.length ? (
                <p className="text-sm text-muted-foreground">Nenhum evento de fraude detectado.</p>
              ) : (
                <div className="space-y-2 max-h-[400px] overflow-y-auto">
                  {recentFraud.map((event) => (
                    <div key={event.id} className="flex items-start gap-3 p-3 rounded-lg bg-muted/50 text-sm">
                      <div className="flex items-center justify-center h-8 w-8 rounded-full bg-amber-500/10 shrink-0">
                        <ShieldAlert className="h-4 w-4 text-amber-500" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="font-medium">{event.event_type}</p>
                        <p className="text-xs text-muted-foreground">
                          Score: +{event.score} | User: {event.user_id?.slice(0, 8) || "N/A"}
                        </p>
                      </div>
                      <span className="text-xs text-muted-foreground whitespace-nowrap">
                        {format(new Date(event.created_at), "dd/MM HH:mm", { locale: ptBR })}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="users" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Usuários Suspeitos</CardTitle>
            </CardHeader>
            <CardContent>
              {!suspiciousUsers?.length ? (
                <p className="text-sm text-muted-foreground">Nenhum usuário com risco elevado.</p>
              ) : (
                <div className="space-y-2 max-h-[400px] overflow-y-auto">
                  {suspiciousUsers.map((user) => (
                    <div key={user.user_id} className="flex items-center gap-3 p-3 rounded-lg bg-muted/50 text-sm">
                      <div className="flex-1 min-w-0">
                        <p className="font-medium">{user.full_name || "Sem nome"}</p>
                        <p className="text-xs text-muted-foreground">
                          {user.phone || "Sem telefone"} | Score: {user.risk_score}
                        </p>
                      </div>
                      {riskBadge(user.risk_level)}
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="alerts" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Alertas Ativos</CardTitle>
            </CardHeader>
            <CardContent>
              {!activeAlerts?.length ? (
                <p className="text-sm text-muted-foreground">Nenhum alerta ativo. Sistema operando normalmente.</p>
              ) : (
                <div className="space-y-2 max-h-[400px] overflow-y-auto">
                  {activeAlerts.map((alert) => (
                    <div key={alert.id} className="flex items-start gap-3 p-3 rounded-lg bg-muted/50 text-sm">
                      <Badge variant="outline" className={
                        alert.severity === "critical" ? "bg-destructive/10 text-destructive border-destructive/20" :
                        alert.severity === "warning" ? "bg-amber-500/10 text-amber-600 border-amber-500/20" :
                        "bg-blue-500/10 text-blue-600 border-blue-500/20"
                      }>
                        {alert.severity}
                      </Badge>
                      <div className="flex-1 min-w-0">
                        <p className="font-medium">{alert.type}</p>
                        <p className="text-xs text-muted-foreground mt-0.5">{alert.message}</p>
                      </div>
                      <span className="text-xs text-muted-foreground whitespace-nowrap">
                        {format(new Date(alert.created_at), "dd/MM HH:mm", { locale: ptBR })}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Logs Tab */}
        <TabsContent value="logs" className="space-y-4">
          <Card>
            <CardContent className="p-4">
              <div className="flex flex-col sm:flex-row gap-3">
                <div className="relative flex-1">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                  <Input placeholder="Buscar na descrição..." value={logSearch} onChange={(e) => setLogSearch(e.target.value)} className="pl-9" />
                </div>
                <Select value={eventFilter} onValueChange={setEventFilter}>
                  <SelectTrigger className="w-full sm:w-48"><SelectValue placeholder="Tipo de evento" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Todos os eventos</SelectItem>
                    {Object.entries(EVENT_LABELS).map(([k, v]) => (
                      <SelectItem key={k} value={k}>{v}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Select value={severityFilter} onValueChange={setSeverityFilter}>
                  <SelectTrigger className="w-full sm:w-40"><SelectValue placeholder="Severity" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Todas</SelectItem>
                    <SelectItem value="info">Info</SelectItem>
                    <SelectItem value="warning">Warning</SelectItem>
                    <SelectItem value="critical">Critical</SelectItem>
                  </SelectContent>
                </Select>
                <Select value={tenantFilter} onValueChange={setTenantFilter}>
                  <SelectTrigger className="w-full sm:w-48"><SelectValue placeholder="Tenant" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Todos os tenants</SelectItem>
                    {barbershops.map(b => (
                      <SelectItem key={b.id} value={b.id}>{b.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-0">
              {logsLoading ? (
                <div className="p-4 space-y-3">
                  {Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-12 w-full" />)}
                </div>
              ) : (
                <>
                  <div className="overflow-x-auto">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Data</TableHead>
                          <TableHead>Tenant</TableHead>
                          <TableHead>Evento</TableHead>
                          <TableHead>Severity</TableHead>
                          <TableHead>Descrição</TableHead>
                          <TableHead>Ator</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {logs.length === 0 ? (
                          <TableRow>
                            <TableCell colSpan={6} className="text-center py-8 text-muted-foreground">
                              Nenhum log encontrado.
                            </TableCell>
                          </TableRow>
                        ) : (
                          logs.map((log) => (
                            <TableRow key={log.id}>
                              <TableCell className="text-sm whitespace-nowrap">
                                {format(new Date(log.created_at), "dd/MM/yyyy HH:mm")}
                              </TableCell>
                              <TableCell className="font-medium text-sm">{getTenantName(log.barbershop_id)}</TableCell>
                              <TableCell>
                                <Badge className={`text-xs ${EVENT_COLORS[log.event_type] || "bg-muted text-muted-foreground"}`}>
                                  {EVENT_LABELS[log.event_type] || log.event_type}
                                </Badge>
                              </TableCell>
                              <TableCell>
                                <Badge variant="outline" className={`text-xs ${SEVERITY_BADGE[log.severity] || SEVERITY_BADGE.info}`}>
                                  {log.severity}
                                </Badge>
                              </TableCell>
                              <TableCell className="text-sm max-w-xs truncate">{log.description}</TableCell>
                              <TableCell className="text-sm capitalize">{log.actor}</TableCell>
                            </TableRow>
                          ))
                        )}
                      </TableBody>
                    </Table>
                  </div>

                  {logsTotalPages > 1 && (
                    <div className="flex items-center justify-between px-4 py-3 border-t border-border">
                      <p className="text-sm text-muted-foreground">
                        {logsTotal} registro(s) — Página {logsPage + 1} de {logsTotalPages}
                      </p>
                      <div className="flex gap-1">
                        <Button variant="outline" size="sm" disabled={logsPage === 0} onClick={() => setLogsPage(p => p - 1)}>
                          <ChevronLeft className="h-4 w-4" />
                        </Button>
                        <Button variant="outline" size="sm" disabled={logsPage >= logsTotalPages - 1} onClick={() => setLogsPage(p => p + 1)}>
                          <ChevronRight className="h-4 w-4" />
                        </Button>
                      </div>
                    </div>
                  )}
                </>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Audit Trail Tab */}
        <TabsContent value="audit">
          <AuditTrailTab />
        </TabsContent>
      </Tabs>
    </div>
  );
};

export default OwnerMonitoringPage;
