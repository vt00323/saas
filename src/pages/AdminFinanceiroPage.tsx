import { useState, useEffect, useMemo } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useTenant } from "@/contexts/TenantContext";
import { Card, CardContent } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { DollarSign, Users, TrendingUp, ArrowUpRight } from "lucide-react";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell, Legend } from "recharts";
import FeatureGate from "@/components/admin/FeatureGate";

const COLORS = ["hsl(var(--primary))", "#f59e0b", "#10b981", "#8b5cf6", "#ef4444", "#06b6d4"];

const AdminFinanceiroPage = () => {
  const { barbershopId } = useTenant();
  const [appointments, setAppointments] = useState<any[]>([]);
  const [services, setServices] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchData();
  }, [barbershopId]);

  const fetchData = async () => {
    if (!barbershopId) return;
    setLoading(true);
    const [apptRes, svcRes] = await Promise.all([
      supabase.from("appointments").select("*, barbers(name), services(name, price)").eq("barbershop_id", barbershopId).order("appointment_date", { ascending: false }),
      supabase.from("services").select("id, name, price").eq("barbershop_id", barbershopId),
    ]);

    const rawAppts = apptRes.data || [];

    // Fetch profile names for registered users
    const userIds = [...new Set(rawAppts.filter(a => a.user_id).map(a => a.user_id))];
    let profileMap: Record<string, string> = {};
    if (userIds.length > 0) {
      const { data: profiles } = await supabase.from("profiles").select("user_id, full_name").in("user_id", userIds);
      profileMap = Object.fromEntries((profiles || []).map(p => [p.user_id, p.full_name]));
    }

    // Attach client_name to each appointment
    const enriched = rawAppts.map(a => ({
      ...a,
      client_name: a.guest_name || profileMap[a.user_id] || null,
    }));

    setAppointments(enriched);
    setServices(svcRes.data || []);
    setLoading(false);
  };

  const now = new Date();
  const currentMonth = now.getMonth();
  const currentYear = now.getFullYear();

  const thisMonthAppts = useMemo(() =>
    appointments.filter(a => {
      const d = new Date(a.appointment_date);
      return d.getMonth() === currentMonth && d.getFullYear() === currentYear;
    }), [appointments, currentMonth, currentYear]);

  const lastMonthAppts = useMemo(() =>
    appointments.filter(a => {
      const d = new Date(a.appointment_date);
      const lm = currentMonth === 0 ? 11 : currentMonth - 1;
      const ly = currentMonth === 0 ? currentYear - 1 : currentYear;
      return d.getMonth() === lm && d.getFullYear() === ly;
    }), [appointments, currentMonth, currentYear]);

  const faturamentoAtual = useMemo(() =>
    thisMonthAppts.reduce((sum, a) => sum + (Number(a.services?.price) || 0), 0), [thisMonthAppts]);

  const faturamentoAnterior = useMemo(() =>
    lastMonthAppts.reduce((sum, a) => sum + (Number(a.services?.price) || 0), 0), [lastMonthAppts]);

  const totalAgendamentos = thisMonthAppts.length;
  const totalAnterior = lastMonthAppts.length;

  const pctFat = faturamentoAnterior > 0 ? (((faturamentoAtual - faturamentoAnterior) / faturamentoAnterior) * 100).toFixed(1) : "0.0";
  const pctAgend = totalAnterior > 0 ? (((totalAgendamentos - totalAnterior) / totalAnterior) * 100).toFixed(1) : "0.0";

  // Monthly revenue chart (last 6 months)
  const monthlyData = useMemo(() => {
    const months: { name: string; total: number }[] = [];
    for (let i = 5; i >= 0; i--) {
      const d = new Date(currentYear, currentMonth - i, 1);
      const monthName = d.toLocaleString("pt-BR", { month: "short" }).replace(".", "");
      const monthAppts = appointments.filter(a => {
        const ad = new Date(a.appointment_date);
        return ad.getMonth() === d.getMonth() && ad.getFullYear() === d.getFullYear();
      });
      const total = monthAppts.reduce((s, a) => s + (Number(a.services?.price) || 0), 0);
      months.push({ name: monthName.charAt(0).toUpperCase() + monthName.slice(1), total });
    }
    return months;
  }, [appointments, currentMonth, currentYear]);

  // Services distribution for pie chart
  const serviceDistribution = useMemo(() => {
    const counts: Record<string, number> = {};
    thisMonthAppts.forEach(a => {
      const name = a.services?.name || "Outro";
      counts[name] = (counts[name] || 0) + 1;
    });
    return Object.entries(counts).map(([name, value]) => ({ name, value }));
  }, [thisMonthAppts]);

  const recentAppts = appointments.slice(0, 10);

  return (
    <FeatureGate feature="reports">
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold">Financeiro</h1>
          <p className="text-muted-foreground">Visão geral do seu negócio</p>
        </div>

        {/* Metric cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <Card className="bg-card border-border">
            <CardContent className="p-5">
              <div className="flex items-center justify-between mb-2">
                <span className="text-sm text-muted-foreground">Faturamento</span>
                <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center">
                  <DollarSign size={16} className="text-primary" />
                </div>
              </div>
              <p className="text-2xl font-bold">R$ {faturamentoAtual.toFixed(0)}</p>
              <p className="text-xs text-muted-foreground flex items-center gap-1 mt-1">
                <ArrowUpRight size={12} className="text-primary" />
                {pctFat}% vs mês anterior
              </p>
            </CardContent>
          </Card>

          <Card className="bg-card border-border">
            <CardContent className="p-5">
              <div className="flex items-center justify-between mb-2">
                <span className="text-sm text-muted-foreground">Total de Agendamentos</span>
                <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center">
                  <Users size={16} className="text-primary" />
                </div>
              </div>
              <p className="text-2xl font-bold">{totalAgendamentos}</p>
              <p className="text-xs text-muted-foreground flex items-center gap-1 mt-1">
                <ArrowUpRight size={12} className="text-primary" />
                {pctAgend}% vs mês anterior
              </p>
            </CardContent>
          </Card>

          <Card className="bg-card border-border">
            <CardContent className="p-5">
              <div className="flex items-center justify-between mb-2">
                <span className="text-sm text-muted-foreground">Ticket Médio</span>
                <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center">
                  <TrendingUp size={16} className="text-primary" />
                </div>
              </div>
              <p className="text-2xl font-bold">
                R$ {totalAgendamentos > 0 ? (faturamentoAtual / totalAgendamentos).toFixed(2) : "0.00"}
              </p>
              <p className="text-xs text-muted-foreground flex items-center gap-1 mt-1">
                <ArrowUpRight size={12} className="text-primary" />
                vs mês anterior
              </p>
            </CardContent>
          </Card>
        </div>

        {/* Charts */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <Card className="bg-card border-border lg:col-span-2">
            <CardContent className="p-5">
              <div className="flex items-center justify-between mb-4">
                <h3 className="font-semibold">Faturamento Mensal</h3>
                <span className="text-xs text-muted-foreground">Últimos 6 meses</span>
              </div>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={monthlyData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                    <XAxis dataKey="name" tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 12 }} />
                    <YAxis tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 12 }} />
                    <Tooltip
                      contentStyle={{ backgroundColor: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: 8 }}
                      labelStyle={{ color: "hsl(var(--foreground))" }}
                      formatter={(value: number) => [`R$ ${value.toFixed(2)}`, "Faturamento"]}
                    />
                    <Bar dataKey="total" fill="hsl(var(--primary))" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </CardContent>
          </Card>

          <Card className="bg-card border-border">
            <CardContent className="p-5">
              <h3 className="font-semibold mb-4">Serviços por Tipo</h3>
              <div className="h-64">
                {serviceDistribution.length > 0 ? (
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={serviceDistribution}
                        cx="50%"
                        cy="45%"
                        innerRadius={50}
                        outerRadius={80}
                        paddingAngle={3}
                        dataKey="value"
                      >
                        {serviceDistribution.map((_, i) => (
                          <Cell key={i} fill={COLORS[i % COLORS.length]} />
                        ))}
                      </Pie>
                      <Legend
                        verticalAlign="bottom"
                        iconType="circle"
                        formatter={(value) => <span className="text-xs text-muted-foreground">{value}</span>}
                      />
                      <Tooltip
                        contentStyle={{ backgroundColor: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: 8 }}
                      />
                    </PieChart>
                  </ResponsiveContainer>
                ) : (
                  <div className="h-full flex items-center justify-center text-muted-foreground text-sm">Sem dados</div>
                )}
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Recent appointments table */}
        <Card className="bg-card border-border">
          <CardContent className="p-5">
            <h3 className="font-semibold mb-4">Agendamentos Recentes</h3>
            {/* Desktop Table */}
            <div className="hidden md:block rounded-lg border border-border overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow className="border-border">
                    <TableHead>Cliente</TableHead>
                    <TableHead>Serviço</TableHead>
                    <TableHead>Data</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Valor</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {loading ? (
                    <TableRow><TableCell colSpan={5} className="text-center py-8 text-muted-foreground">Carregando...</TableCell></TableRow>
                  ) : recentAppts.length === 0 ? (
                    <TableRow><TableCell colSpan={5} className="text-center py-8 text-muted-foreground">Nenhum agendamento encontrado.</TableCell></TableRow>
                  ) : (
                    recentAppts.map((a) => (
                      <TableRow key={a.id} className="border-border">
                        <TableCell className="font-medium">{a.client_name || "Cliente"}</TableCell>
                        <TableCell>{a.services?.name || "—"}</TableCell>
                        <TableCell>{new Date(a.appointment_date + "T00:00:00").toLocaleDateString("pt-BR")}</TableCell>
                        <TableCell>
                          <span className={`text-xs px-2 py-0.5 rounded-full ${
                            a.status === "confirmed" ? "bg-primary/10 text-primary" :
                            a.status === "completed" ? "bg-green-500/10 text-green-500" :
                            a.status === "pending" ? "bg-orange-500/10 text-orange-500" :
                            a.status === "no_show" ? "bg-amber-500/10 text-amber-500" :
                            "bg-destructive/10 text-destructive"
                          }`}>
                            {a.status === "confirmed" ? "Confirmado" : a.status === "completed" ? "Concluído" : a.status === "cancelled" ? "Cancelado" : a.status === "pending" ? "Pendente" : a.status === "no_show" ? "Ausente" : a.status}
                          </span>
                        </TableCell>
                        <TableCell className="text-right font-medium">
                          {a.services?.price ? `R$ ${Number(a.services.price).toFixed(2)}` : "—"}
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </div>

            {/* Mobile Cards */}
            <div className="md:hidden space-y-3">
              {loading ? (
                <div className="text-center py-8 text-muted-foreground">Carregando...</div>
              ) : recentAppts.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">Nenhum agendamento encontrado.</div>
              ) : (
                recentAppts.map((a) => (
                  <div key={a.id} className="rounded-lg border border-border bg-card p-4 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="font-medium text-sm">{a.client_name || "Cliente"}</span>
                      <span className={`text-xs px-2 py-0.5 rounded-full ${
                        a.status === "confirmed" ? "bg-primary/10 text-primary" :
                        a.status === "completed" ? "bg-green-500/10 text-green-500" :
                        a.status === "pending" ? "bg-orange-500/10 text-orange-500" :
                        a.status === "no_show" ? "bg-amber-500/10 text-amber-500" :
                        "bg-destructive/10 text-destructive"
                      }`}>
                        {a.status === "confirmed" ? "Confirmado" : a.status === "completed" ? "Concluído" : a.status === "cancelled" ? "Cancelado" : a.status === "pending" ? "Pendente" : a.status === "no_show" ? "Ausente" : a.status}
                      </span>
                    </div>
                    <p className="text-xs text-muted-foreground">{a.services?.name || "—"} · {new Date(a.appointment_date + "T00:00:00").toLocaleDateString("pt-BR")}</p>
                    <p className="text-sm font-semibold text-primary">
                      {a.services?.price ? `R$ ${Number(a.services.price).toFixed(2)}` : "—"}
                    </p>
                  </div>
                ))
              )}
            </div>
          </CardContent>
        </Card>
      </div>
    </FeatureGate>
  );
};

export default AdminFinanceiroPage;
