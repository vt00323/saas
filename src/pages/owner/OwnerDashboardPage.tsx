import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useTenant } from "@/contexts/TenantContext";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger, DropdownMenuSeparator } from "@/components/ui/dropdown-menu";
import { TenantStatusBadge } from "@/components/owner/TenantStatusBadge";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Building2, Users, AlertTriangle, Ban, Search, Eye, DollarSign, Clock,
  TrendingUp, MoreVertical, Shield, ShieldOff, CalendarPlus, ArrowRightLeft,
  UserPlus, LogIn, Plus, Scissors, Calendar, BarChart3, Percent, XCircle
} from "lucide-react";
import { format, differenceInDays, isToday, addDays, isBefore, parseISO, startOfDay, startOfWeek, startOfMonth, subDays } from "date-fns";
import { ptBR } from "date-fns/locale";
import { toast } from "sonner";
import {
  AreaChart, Area, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, PieChart, Pie, Cell, Legend
} from "recharts";

type Tenant = {
  id: string; name: string; slug: string; status: string; plan: string;
  plan_id: string | null; trial_ends_at: string | null;
  billing_due_date: string | null; created_at: string; is_active: boolean;
};
type Plan = { id: string; name: string; price: number; is_active: boolean };

const OwnerDashboardPage = () => {
  const [tenants, setTenants] = useState<Tenant[]>([]);
  const [plans, setPlans] = useState<Plan[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const navigate = useNavigate();
  const { setTenant } = useTenant();

  // Operational metrics
  const [appointments, setAppointments] = useState<any[]>([]);
  const [comandas, setComandas] = useState<any[]>([]);
  const [topServices, setTopServices] = useState<{ name: string; count: number }[]>([]);
  const [topBarbers, setTopBarbers] = useState<{ name: string; revenue: number; count: number }[]>([]);
  const [dailyRevenue, setDailyRevenue] = useState<{ date: string; receita: number }[]>([]);

  // Dialogs
  const [changePlanOpen, setChangePlanOpen] = useState(false);
  const [extendTrialOpen, setExtendTrialOpen] = useState(false);
  const [createTenantOpen, setCreateTenantOpen] = useState(false);
  const [actionTenant, setActionTenant] = useState<Tenant | null>(null);
  const [selectedPlanId, setSelectedPlanId] = useState("none");
  const [extendDays, setExtendDays] = useState(7);
  const [newTenantForm, setNewTenantForm] = useState({ barbershop_name: "", email: "", password: "", full_name: "", phone: "" });
  const [creating, setCreating] = useState(false);

  const now = new Date();
  const todayStart = startOfDay(now);
  const weekStart = startOfWeek(now, { weekStartsOn: 1 });
  const monthStart = startOfMonth(now);

  const fetchData = async () => {
    try {
      const [tenantsRes, plansRes, apptRes, comandasRes] = await Promise.all([
        supabase.from("barbershops").select("id, name, slug, status, plan, plan_id, trial_ends_at, billing_due_date, created_at, is_active").order("created_at", { ascending: false }),
        supabase.from("plans").select("id, name, price, is_active").order("price"),
        supabase.from("appointments").select("id, appointment_date, status, service_id, barber_id, barbershop_id, created_at").gte("appointment_date", subDays(now, 30).toISOString().split("T")[0]),
        supabase.from("comandas").select("id, total, status, closed_at, barber_id, barbershop_id, created_at").eq("status", "fechada").gte("created_at", subDays(now, 30).toISOString()),
      ]);
      setTenants((tenantsRes.data as Tenant[]) || []);
      setPlans((plansRes.data as Plan[]) || []);
      setAppointments(apptRes.data || []);
      setComandas(comandasRes.data || []);

      // Top services
      const serviceIds = (apptRes.data || []).map((a: any) => a.service_id).filter(Boolean);
      if (serviceIds.length > 0) {
        const uniqueIds = [...new Set(serviceIds)];
        const { data: services } = await supabase.from("services").select("id, name").in("id", uniqueIds.slice(0, 50));
        const serviceMap = new Map((services || []).map(s => [s.id, s.name]));
        const counts: Record<string, number> = {};
        serviceIds.forEach(id => { counts[id] = (counts[id] || 0) + 1; });
        const sorted = Object.entries(counts).sort((a, b) => b[1] - a[1]).slice(0, 5);
        setTopServices(sorted.map(([id, count]) => ({ name: serviceMap.get(id) || "Serviço", count })));
      }

      // Top barbers by revenue
      const barberRevenue: Record<string, { revenue: number; count: number }> = {};
      (comandasRes.data || []).forEach((c: any) => {
        if (c.barber_id) {
          if (!barberRevenue[c.barber_id]) barberRevenue[c.barber_id] = { revenue: 0, count: 0 };
          barberRevenue[c.barber_id].revenue += Number(c.total);
          barberRevenue[c.barber_id].count += 1;
        }
      });
      const barberIds = Object.keys(barberRevenue);
      if (barberIds.length > 0) {
        const { data: barbers } = await supabase.from("barbers").select("id, name").in("id", barberIds.slice(0, 50));
        const barberMap = new Map((barbers || []).map(b => [b.id, b.name]));
        const sorted = Object.entries(barberRevenue).sort((a, b) => b[1].revenue - a[1].revenue).slice(0, 5);
        setTopBarbers(sorted.map(([id, data]) => ({ name: barberMap.get(id) || "Barbeiro", ...data })));
      }

      // Daily revenue (last 30 days)
      const dailyMap: Record<string, number> = {};
      (comandasRes.data || []).forEach((c: any) => {
        const d = c.closed_at ? format(new Date(c.closed_at), "dd/MM") : format(new Date(c.created_at), "dd/MM");
        dailyMap[d] = (dailyMap[d] || 0) + Number(c.total);
      });
      const last14: { date: string; receita: number }[] = [];
      for (let i = 13; i >= 0; i--) {
        const d = subDays(now, i);
        const key = format(d, "dd/MM");
        last14.push({ date: key, receita: dailyMap[key] || 0 });
      }
      setDailyRevenue(last14);
    } catch {
      toast.error("Erro ao carregar dados");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchData(); }, []);

  // Derived SaaS metrics
  const activeTenants = tenants.filter(t => t.status === "active");
  const mrr = activeTenants.reduce((sum, t) => {
    const plan = plans.find(p => p.id === t.plan_id);
    return sum + (plan?.price || 0);
  }, 0);
  const newToday = tenants.filter(t => isToday(new Date(t.created_at))).length;
  const trialsEnding = tenants.filter(t => {
    if (t.status !== "trial" || !t.trial_ends_at) return false;
    return differenceInDays(new Date(t.trial_ends_at), now) <= 3 && differenceInDays(new Date(t.trial_ends_at), now) >= 0;
  }).length;
  const pastDue = tenants.filter(t => t.status === "past_due").length;
  const blocked = tenants.filter(t => t.status === "blocked").length;

  // Operational metrics
  const todayAppts = appointments.filter(a => a.appointment_date === format(now, "yyyy-MM-dd"));
  const weekAppts = appointments.filter(a => new Date(a.appointment_date) >= weekStart);
  const monthAppts = appointments.filter(a => new Date(a.appointment_date) >= monthStart);
  const cancelledAppts = appointments.filter(a => a.status === "cancelled" || a.status === "absent");
  const cancelRate = appointments.length > 0 ? ((cancelledAppts.length / appointments.length) * 100).toFixed(1) : "0";
  const monthRevenue = comandas.reduce((s, c) => s + Number(c.total), 0);

  // Status distribution for pie
  const statusData = [
    { name: "Ativo", value: activeTenants.length, color: "hsl(142, 71%, 45%)" },
    { name: "Trial", value: tenants.filter(t => t.status === "trial").length, color: "hsl(262, 83%, 58%)" },
    { name: "Em Atraso", value: pastDue, color: "hsl(38, 92%, 50%)" },
    { name: "Bloqueado", value: blocked, color: "hsl(0, 84%, 60%)" },
    { name: "Cancelado", value: tenants.filter(t => t.status === "canceled").length, color: "hsl(0, 0%, 45%)" },
  ].filter(d => d.value > 0);

  // Alerts
  const alerts: { text: string; variant: "warning" | "danger" | "info" }[] = [];
  if (pastDue > 0) alerts.push({ text: `${pastDue} tenant(s) em atraso de pagamento`, variant: "danger" });
  if (trialsEnding > 0) alerts.push({ text: `${trialsEnding} trial(s) vencem nos próximos 3 dias`, variant: "warning" });
  if (todayAppts.filter(a => a.status === "pending").length > 5) alerts.push({ text: `${todayAppts.filter(a => a.status === "pending").length} agendamentos pendentes hoje`, variant: "warning" });
  if (Number(cancelRate) > 20) alerts.push({ text: `Taxa de cancelamento alta: ${cancelRate}%`, variant: "danger" });
  if (newToday > 0) alerts.push({ text: `${newToday} novo(s) cadastro(s) hoje`, variant: "info" });

  const alertStyles = {
    danger: "bg-red-500/10 border-red-500/30 text-red-400",
    warning: "bg-amber-500/10 border-amber-500/30 text-amber-400",
    info: "bg-primary/10 border-primary/30 text-primary",
  };

  const metrics = [
    { label: "MRR", value: `R$ ${mrr.toFixed(0)}`, icon: DollarSign, color: "text-emerald-500" },
    { label: "Receita Mês", value: `R$ ${monthRevenue.toFixed(0)}`, icon: TrendingUp, color: "text-emerald-500" },
    { label: "Agendamentos Hoje", value: todayAppts.length, icon: Calendar, color: "text-primary" },
    { label: "Semana", value: weekAppts.length, icon: Calendar, color: "text-blue-500" },
    { label: "Mês", value: monthAppts.length, icon: BarChart3, color: "text-blue-500" },
    { label: "Tenants Ativos", value: activeTenants.length, icon: Building2, color: "text-emerald-500" },
    { label: "Cancelamentos", value: `${cancelRate}%`, icon: XCircle, color: "text-red-400" },
    { label: "Trials Acabando", value: trialsEnding, icon: Clock, color: "text-amber-500" },
  ];

  // Helpers
  const getActorId = async () => {
    const { data } = await supabase.auth.getUser();
    return data?.user?.id || null;
  };

  const getRiskBadge = (t: Tenant) => {
    if (t.status === "blocked" || t.status === "canceled") return <Badge variant="destructive" className="text-xs">Inativo</Badge>;
    if (t.status === "past_due") return <Badge className="bg-red-500/20 text-red-400 border-red-500/30 text-xs">Atraso</Badge>;
    if (t.billing_due_date) {
      const daysLeft = differenceInDays(parseISO(t.billing_due_date), now);
      if (daysLeft < 0) return <Badge className="bg-red-500/20 text-red-400 border-red-500/30 text-xs">Vencido</Badge>;
      if (daysLeft <= 7) return <Badge className="bg-amber-500/20 text-amber-400 border-amber-500/30 text-xs">Risco</Badge>;
      return <Badge className="bg-emerald-500/20 text-emerald-400 border-emerald-500/30 text-xs">Ok</Badge>;
    }
    if (t.status === "trial") return <Badge className="bg-primary/20 text-primary border-primary/30 text-xs">Trial</Badge>;
    return <Badge className="bg-emerald-500/20 text-emerald-400 border-emerald-500/30 text-xs">Ok</Badge>;
  };

  const getDaysRemaining = (t: Tenant) => {
    if (t.status === "trial" && t.trial_ends_at) {
      const d = differenceInDays(new Date(t.trial_ends_at), now);
      return d >= 0 ? `${d}d trial` : "Expirado";
    }
    if (t.billing_due_date) {
      const d = differenceInDays(parseISO(t.billing_due_date), now);
      return d >= 0 ? `${d}d` : `${Math.abs(d)}d atraso`;
    }
    return "—";
  };

  // Actions (same as before)
  const handleImpersonate = async (t: Tenant) => {
    setTenant(t.id, t.slug, t.name);
    localStorage.setItem("owner_impersonating", "true");
    const actorId = await getActorId();
    await supabase.from("owner_logs").insert({ barbershop_id: t.id, event_type: "impersonation_start", description: `Owner acessou dashboard de ${t.name}`, severity: "warning", actor_id: actorId } as any);
    toast.success(`Acessando ${t.name}`);
    navigate("/admin");
  };

  const handleChangePlan = (t: Tenant) => { setActionTenant(t); setSelectedPlanId(t.plan_id || "none"); setChangePlanOpen(true); };
  const handleExtendTrial = (t: Tenant) => { setActionTenant(t); setExtendDays(7); setExtendTrialOpen(true); };

  const handleSavePlan = async () => {
    if (!actionTenant) return;
    try {
      const planId = selectedPlanId === "none" ? null : selectedPlanId;
      const newPlan = plans.find(p => p.id === planId);
      const planName = newPlan?.name || "basic";
      await supabase.from("barbershops").update({ plan_id: planId, plan: planName }).eq("id", actionTenant.id);
      const actorId = await getActorId();
      await supabase.from("owner_logs").insert({ barbershop_id: actionTenant.id, event_type: "plan_changed", description: `Plano de ${actionTenant.name} alterado para ${planName}`, metadata: {}, severity: "info", actor_id: actorId } as any);
      toast.success(`Plano atualizado`);
      setChangePlanOpen(false);
      fetchData();
    } catch { toast.error("Erro ao atualizar plano"); }
  };

  const handleSaveExtendTrial = async () => {
    if (!actionTenant) return;
    try {
      const newEnd = addDays(actionTenant.trial_ends_at ? new Date(actionTenant.trial_ends_at) : now, extendDays).toISOString();
      await supabase.from("barbershops").update({ trial_ends_at: newEnd, status: "trial" }).eq("id", actionTenant.id);
      toast.success(`Trial estendido em ${extendDays} dias`);
      setExtendTrialOpen(false);
      fetchData();
    } catch { toast.error("Erro"); }
  };

  const handleBlock = async (t: Tenant) => {
    await supabase.from("barbershops").update({ status: "blocked", is_active: false }).eq("id", t.id);
    toast.success(`${t.name} bloqueada`);
    fetchData();
  };

  const handleUnblock = async (t: Tenant) => {
    await supabase.from("barbershops").update({ status: "active", is_active: true }).eq("id", t.id);
    toast.success(`${t.name} desbloqueada`);
    fetchData();
  };

  const handleCreateTenant = async () => {
    if (!newTenantForm.barbershop_name || !newTenantForm.email || !newTenantForm.password) {
      toast.error("Preencha nome, email e senha"); return;
    }
    setCreating(true);
    try {
      const { data, error } = await supabase.functions.invoke("owner-actions", {
        body: { action: "create-tenant-with-owner", ...newTenantForm },
      });
      if (error) throw new Error(error.message);
      if (data?.error) throw new Error(data.error);
      toast.success(`Barbearia "${newTenantForm.barbershop_name}" criada!`);
      setCreateTenantOpen(false);
      setNewTenantForm({ barbershop_name: "", email: "", password: "", full_name: "", phone: "" });
      fetchData();
    } catch (e: any) {
      toast.error(e.message || "Erro ao criar barbearia");
    } finally { setCreating(false); }
  };

  const filtered = tenants.filter((t) => {
    if ((t as any).deleted_at) return false;
    const matchSearch = t.name.toLowerCase().includes(search.toLowerCase()) || t.slug.toLowerCase().includes(search.toLowerCase());
    const matchStatus = statusFilter === "all" || t.status === statusFilter;
    return matchSearch && matchStatus;
  });

  const tooltipStyle = {
    backgroundColor: "hsl(var(--card))",
    border: "1px solid hsl(var(--border))",
    borderRadius: 8,
    fontSize: 12,
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold">Control Center</h1>
          <p className="text-xs sm:text-sm text-muted-foreground">
            {format(now, "EEEE, d 'de' MMMM 'de' yyyy", { locale: ptBR })}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button size="sm" variant="outline" className="gap-1 text-xs sm:text-sm" onClick={async () => {
            toast.loading("Populando dados de teste...");
            try {
              const { data, error } = await supabase.functions.invoke("seed-data", { body: {} });
              toast.dismiss();
              if (error) { toast.error(error.message); return; }
              if (data?.error) { toast.error(data.error); return; }
              toast.success("Dados criados! " + (data?.results?.join(", ") || ""));
              fetchData();
            } catch (e: any) { toast.dismiss(); toast.error(e.message); }
          }}>
            <BarChart3 className="h-4 w-4" /> Popular Dados
          </Button>
          <Button size="sm" variant="outline" className="gap-1 text-xs sm:text-sm" onClick={() => setCreateTenantOpen(true)}>
            <Plus className="h-4 w-4" /> Nova Barbearia
          </Button>
          <Badge variant="outline" className="text-xs gap-1 hidden sm:flex">
            <TrendingUp className="h-3 w-3" /> {tenants.length} tenants
          </Badge>
        </div>
      </div>

      {/* Alerts */}
      {alerts.length > 0 && (
        <div className="space-y-2">
          {alerts.map((a, i) => (
            <div key={i} className={`flex items-center gap-2 px-4 py-2.5 rounded-lg border text-sm font-medium ${alertStyles[a.variant]}`}>
              <AlertTriangle className="h-4 w-4 shrink-0" />
              {a.text}
            </div>
          ))}
        </div>
      )}

      {/* Metric Cards */}
      {loading ? (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {Array.from({ length: 8 }).map((_, i) => <Card key={i}><CardContent className="pt-4 pb-3 px-4"><Skeleton className="h-10 w-full" /></CardContent></Card>)}
        </div>
      ) : (
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {metrics.map((m) => (
            <Card key={m.label} className="hover:border-primary/30 transition-colors">
              <CardContent className="pt-3 pb-2.5 px-3 sm:pt-4 sm:pb-3 sm:px-4 flex items-center gap-2 sm:gap-3">
                <div className="p-1.5 sm:p-2 rounded-lg bg-muted shrink-0">
                  <m.icon className={`h-3.5 w-3.5 sm:h-4 sm:w-4 ${m.color}`} />
                </div>
                <div className="min-w-0">
                  <p className="text-base sm:text-lg font-bold leading-none truncate">{m.value}</p>
                  <p className="text-[10px] sm:text-[11px] text-muted-foreground mt-0.5 truncate">{m.label}</p>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Charts Row */}
      {!loading && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Revenue Chart */}
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-semibold flex items-center gap-2">
                <DollarSign className="h-4 w-4 text-emerald-500" /> Receita (14 dias)
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="h-52">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={dailyRevenue}>
                    <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                    <XAxis dataKey="date" tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 10 }} />
                    <YAxis tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 10 }} />
                    <Tooltip contentStyle={tooltipStyle} formatter={(v: number) => [`R$ ${v.toFixed(2)}`, "Receita"]} />
                    <Area type="monotone" dataKey="receita" stroke="hsl(var(--primary))" fill="hsl(var(--primary))" fillOpacity={0.15} strokeWidth={2} />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </CardContent>
          </Card>

          {/* Status Distribution */}
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-semibold flex items-center gap-2">
                <Building2 className="h-4 w-4 text-primary" /> Distribuição de Tenants
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="h-52">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={statusData} cx="50%" cy="50%" innerRadius={50} outerRadius={80} paddingAngle={3} dataKey="value" label={({ name, value }) => `${name}: ${value}`} isAnimationActive={false}>
                      {statusData.map((entry, i) => <Cell key={i} fill={entry.color} />)}
                    </Pie>
                    <Tooltip />
                    <Legend />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            </CardContent>
          </Card>

          {/* Top Services */}
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-semibold flex items-center gap-2">
                <Scissors className="h-4 w-4 text-primary" /> Serviços Mais Vendidos
              </CardTitle>
            </CardHeader>
            <CardContent>
              {topServices.length === 0 ? (
                <p className="text-sm text-muted-foreground text-center py-8">Sem dados no período</p>
              ) : (
                <div className="h-52">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={topServices} layout="vertical">
                      <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                      <XAxis type="number" tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 10 }} />
                      <YAxis dataKey="name" type="category" width={100} tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 10 }} />
                      <Tooltip contentStyle={tooltipStyle} />
                      <Bar dataKey="count" fill="hsl(var(--primary))" radius={[0, 4, 4, 0]} name="Agendamentos" />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Top Barbers */}
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-semibold flex items-center gap-2">
                <Users className="h-4 w-4 text-emerald-500" /> Barbeiros Mais Produtivos
              </CardTitle>
            </CardHeader>
            <CardContent>
              {topBarbers.length === 0 ? (
                <p className="text-sm text-muted-foreground text-center py-8">Sem dados no período</p>
              ) : (
                <div className="space-y-3">
                  {topBarbers.map((b, i) => (
                    <div key={i} className="flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <span className="flex items-center justify-center w-7 h-7 rounded-full bg-primary/10 text-primary text-xs font-bold">{i + 1}</span>
                        <div>
                          <p className="text-sm font-medium">{b.name}</p>
                          <p className="text-xs text-muted-foreground">{b.count} atendimentos</p>
                        </div>
                      </div>
                      <span className="text-sm font-bold text-emerald-500">R$ {b.revenue.toFixed(0)}</span>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      )}

      {/* Quick Actions */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <Button variant="outline" className="h-auto py-3 flex-col gap-1" onClick={() => setCreateTenantOpen(true)}>
          <Plus className="h-5 w-5 text-primary" />
          <span className="text-xs">Nova Barbearia</span>
        </Button>
        <Button variant="outline" className="h-auto py-3 flex-col gap-1" onClick={() => navigate("/owner/usuarios")}>
          <Users className="h-5 w-5 text-blue-500" />
          <span className="text-xs">Usuários</span>
        </Button>
        <Button variant="outline" className="h-auto py-3 flex-col gap-1" onClick={() => navigate("/owner/relatorios")}>
          <BarChart3 className="h-5 w-5 text-emerald-500" />
          <span className="text-xs">Relatórios</span>
        </Button>
        <Button variant="outline" className="h-auto py-3 flex-col gap-1" onClick={() => navigate("/owner/metricas")}>
          <TrendingUp className="h-5 w-5 text-amber-500" />
          <span className="text-xs">Métricas SaaS</span>
        </Button>
      </div>

      {/* Tenant Table */}
      <Card>
        <div className="p-4 pb-3 border-b border-border">
          <div className="flex flex-col sm:flex-row gap-2">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input placeholder="Buscar por nome ou slug..." value={search} onChange={(e) => setSearch(e.target.value)} className="pl-9" />
            </div>
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger className="w-full sm:w-40"><SelectValue placeholder="Status" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todos</SelectItem>
                <SelectItem value="trial">Trial</SelectItem>
                <SelectItem value="active">Ativo</SelectItem>
                <SelectItem value="past_due">Em Atraso</SelectItem>
                <SelectItem value="blocked">Bloqueado</SelectItem>
                <SelectItem value="canceled">Cancelado</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>
        <div className="p-0">
          {loading ? (
            <div className="p-4 space-y-3">{Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-12 w-full" />)}</div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Nome</TableHead>
                    <TableHead>Plano</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Risco</TableHead>
                    <TableHead>Restante</TableHead>
                    <TableHead className="text-right">Ações</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filtered.map((t) => (
                    <TableRow key={t.id} className="hover:bg-muted/50">
                      <TableCell>
                        <div>
                          <span className="font-medium">{t.name}</span>
                          <span className="block text-xs text-muted-foreground">/{t.slug}</span>
                        </div>
                      </TableCell>
                      <TableCell className="capitalize">{t.plan}</TableCell>
                      <TableCell><TenantStatusBadge status={t.status} /></TableCell>
                      <TableCell>{getRiskBadge(t)}</TableCell>
                      <TableCell className="text-sm font-medium">{getDaysRemaining(t)}</TableCell>
                      <TableCell className="text-right">
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button size="sm" variant="ghost" className="h-8 w-8 p-0"><MoreVertical className="h-4 w-4" /></Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuItem onClick={() => handleImpersonate(t)}><LogIn className="h-4 w-4 mr-2" /> Acessar Dashboard</DropdownMenuItem>
                            <DropdownMenuItem onClick={() => navigate(`/owner/tenant/${t.id}`)}><Eye className="h-4 w-4 mr-2" /> Ver Detalhes</DropdownMenuItem>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem onClick={() => handleChangePlan(t)}><ArrowRightLeft className="h-4 w-4 mr-2" /> Mudar Plano</DropdownMenuItem>
                            <DropdownMenuItem onClick={() => handleExtendTrial(t)}><CalendarPlus className="h-4 w-4 mr-2" /> Estender Trial</DropdownMenuItem>
                            <DropdownMenuSeparator />
                            {t.status === "blocked" ? (
                              <DropdownMenuItem onClick={() => handleUnblock(t)}><Shield className="h-4 w-4 mr-2" /> Desbloquear</DropdownMenuItem>
                            ) : (
                              <DropdownMenuItem onClick={() => handleBlock(t)} className="text-destructive"><ShieldOff className="h-4 w-4 mr-2" /> Bloquear</DropdownMenuItem>
                            )}
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </TableCell>
                    </TableRow>
                  ))}
                  {filtered.length === 0 && (
                    <TableRow><TableCell colSpan={6} className="text-center text-muted-foreground py-8">Nenhuma barbearia encontrada.</TableCell></TableRow>
                  )}
                </TableBody>
              </Table>
            </div>
          )}
        </div>
      </Card>

      {/* Dialogs */}
      <Dialog open={changePlanOpen} onOpenChange={setChangePlanOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>Mudar Plano — {actionTenant?.name}</DialogTitle></DialogHeader>
          <Select value={selectedPlanId} onValueChange={setSelectedPlanId}>
            <SelectTrigger><SelectValue placeholder="Selecione um plano" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="none">Nenhum</SelectItem>
              {plans.filter(p => p.is_active).map(p => (
                <SelectItem key={p.id} value={p.id}>{p.name} — R$ {Number(p.price).toFixed(2)}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <DialogFooter>
            <Button variant="outline" onClick={() => setChangePlanOpen(false)}>Cancelar</Button>
            <Button onClick={handleSavePlan}>Salvar</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={extendTrialOpen} onOpenChange={setExtendTrialOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>Estender Trial — {actionTenant?.name}</DialogTitle></DialogHeader>
          <div>
            <label className="text-sm font-medium">Dias adicionais</label>
            <Input type="number" value={extendDays} onChange={(e) => setExtendDays(Number(e.target.value))} min={1} max={90} />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setExtendTrialOpen(false)}>Cancelar</Button>
            <Button onClick={handleSaveExtendTrial}>Estender</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={createTenantOpen} onOpenChange={setCreateTenantOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>Nova Barbearia</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div><Label>Nome da Barbearia *</Label><Input value={newTenantForm.barbershop_name} onChange={(e) => setNewTenantForm(f => ({ ...f, barbershop_name: e.target.value }))} placeholder="Ex: Barbearia Premium" /></div>
            <div><Label>Nome do Dono</Label><Input value={newTenantForm.full_name} onChange={(e) => setNewTenantForm(f => ({ ...f, full_name: e.target.value }))} placeholder="Nome completo" /></div>
            <div><Label>Email *</Label><Input type="email" value={newTenantForm.email} onChange={(e) => setNewTenantForm(f => ({ ...f, email: e.target.value }))} placeholder="dono@email.com" /></div>
            <div><Label>Senha *</Label><Input type="password" value={newTenantForm.password} onChange={(e) => setNewTenantForm(f => ({ ...f, password: e.target.value }))} placeholder="Senha inicial" /></div>
            <div><Label>Telefone</Label><Input value={newTenantForm.phone} onChange={(e) => setNewTenantForm(f => ({ ...f, phone: e.target.value }))} placeholder="(00) 00000-0000" /></div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setCreateTenantOpen(false)}>Cancelar</Button>
            <Button onClick={handleCreateTenant} disabled={creating}>{creating ? "Criando..." : "Criar"}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default OwnerDashboardPage;
