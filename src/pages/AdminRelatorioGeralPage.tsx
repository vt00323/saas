import { useState, useEffect, useMemo } from "react";
import FeatureGate from "@/components/admin/FeatureGate";
import { supabase } from "@/integrations/supabase/client";
import { useTenant } from "@/contexts/TenantContext";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import {
  CalendarDays, Users, Scissors, TrendingUp, Clock,
  BarChart3, UserCheck
} from "lucide-react";
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, PieChart, Pie, Cell, Legend, LineChart, Line
} from "recharts";

const COLORS = ["hsl(var(--primary))", "#f59e0b", "#10b981", "#8b5cf6", "#ef4444", "#06b6d4"];

const AdminRelatorioGeralPage = () => {
  const { barbershopId } = useTenant();
  const [appointments, setAppointments] = useState<any[]>([]);
  const [barbers, setBarbers] = useState<any[]>([]);
  const [services, setServices] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [period, setPeriod] = useState("month"); // week, month, year

  useEffect(() => {
    if (!barbershopId) return;
    const load = async () => {
      const [apptRes, barberRes, svcRes] = await Promise.all([
        supabase.from("appointments").select("*, barbers(name), services(name, price, duration_minutes)").eq("barbershop_id", barbershopId).order("appointment_date", { ascending: false }).limit(500),
        supabase.from("barbers").select("id, name").eq("is_active", true).eq("barbershop_id", barbershopId),
        supabase.from("services").select("id, name, price").eq("barbershop_id", barbershopId),
      ]);
      setAppointments(apptRes.data || []);
      setBarbers(barberRes.data || []);
      setServices(svcRes.data || []);
      setLoading(false);
    };
    load();
  }, [barbershopId]);

  const now = new Date();

  const filteredAppts = useMemo(() => {
    return appointments.filter(a => {
      const d = new Date(a.appointment_date);
      if (period === "week") {
        const weekAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
        return d >= weekAgo;
      }
      if (period === "month") {
        return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
      }
      return d.getFullYear() === now.getFullYear();
    });
  }, [appointments, period]);

  const totalAppts = filteredAppts.length;
  const confirmedAppts = filteredAppts.filter(a => a.status === "confirmed" || a.status === "completed").length;
  const cancelledAppts = filteredAppts.filter(a => a.status === "cancelled").length;
  const completedAppts = filteredAppts.filter(a => a.status === "completed").length;
  const cancellationRate = totalAppts > 0 ? ((cancelledAppts / totalAppts) * 100).toFixed(1) : "0";

  // Appointments by barber
  const barberStats = useMemo(() => {
    const counts: Record<string, number> = {};
    filteredAppts.forEach(a => {
      const name = a.barbers?.name || "Sem profissional";
      counts[name] = (counts[name] || 0) + 1;
    });
    return Object.entries(counts)
      .map(([name, value]) => ({ name, value }))
      .sort((a, b) => b.value - a.value);
  }, [filteredAppts]);

  // Services ranking
  const serviceStats = useMemo(() => {
    const counts: Record<string, { count: number; revenue: number }> = {};
    filteredAppts.forEach(a => {
      const name = a.services?.name || "Outro";
      if (!counts[name]) counts[name] = { count: 0, revenue: 0 };
      counts[name].count += 1;
      counts[name].revenue += Number(a.services?.price) || 0;
    });
    return Object.entries(counts)
      .map(([name, data]) => ({ name, ...data }))
      .sort((a, b) => b.count - a.count);
  }, [filteredAppts]);

  // Status distribution
  const statusDistribution = useMemo(() => {
    const counts: Record<string, number> = {};
    filteredAppts.forEach(a => {
      const label = a.status === "confirmed" ? "Confirmado" : a.status === "completed" ? "Concluído" : a.status === "cancelled" ? "Cancelado" : a.status === "no_show" ? "Ausente" : a.status;
      counts[label] = (counts[label] || 0) + 1;
    });
    return Object.entries(counts).map(([name, value]) => ({ name, value }));
  }, [filteredAppts]);

  // Daily trend (last 30 days or week)
  const dailyTrend = useMemo(() => {
    const days = period === "week" ? 7 : period === "month" ? 30 : 12;
    const data: { name: string; agendamentos: number }[] = [];

    if (period === "year") {
      for (let i = 11; i >= 0; i--) {
        const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
        const monthName = d.toLocaleString("pt-BR", { month: "short" }).replace(".", "");
        const count = appointments.filter(a => {
          const ad = new Date(a.appointment_date);
          return ad.getMonth() === d.getMonth() && ad.getFullYear() === d.getFullYear();
        }).length;
        data.push({ name: monthName.charAt(0).toUpperCase() + monthName.slice(1), agendamentos: count });
      }
    } else {
      for (let i = days - 1; i >= 0; i--) {
        const d = new Date(now.getTime() - i * 24 * 60 * 60 * 1000);
        const label = d.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" });
        const dateStr = d.toISOString().split("T")[0];
        const count = appointments.filter(a => a.appointment_date === dateStr).length;
        data.push({ name: label, agendamentos: count });
      }
    }
    return data;
  }, [appointments, period]);

  // Busiest day of week
  const busiestDay = useMemo(() => {
    const days = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];
    const counts = [0, 0, 0, 0, 0, 0, 0];
    filteredAppts.forEach(a => {
      const d = new Date(a.appointment_date + "T12:00:00");
      counts[d.getDay()]++;
    });
    return days.map((name, i) => ({ name, value: counts[i] }));
  }, [filteredAppts]);

  if (loading) return <div className="flex items-center justify-center h-64 text-muted-foreground">Carregando...</div>;

  return (
    <FeatureGate feature="reports" planName="Pro">
    <div className="space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-4">
        <div>
          <h1 className="text-2xl font-bold">Relatório Geral</h1>
          <p className="text-muted-foreground text-sm">Visão completa das operações do seu negócio.</p>
        </div>
        <Select value={period} onValueChange={setPeriod}>
          <SelectTrigger className="w-40"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="week">Última Semana</SelectItem>
            <SelectItem value="month">Este Mês</SelectItem>
            <SelectItem value="year">Este Ano</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card className="bg-card border-border">
          <CardContent className="p-4">
            <div className="flex items-center gap-2 mb-1">
              <CalendarDays size={16} className="text-primary" />
              <span className="text-xs text-muted-foreground">Total Agendamentos</span>
            </div>
            <p className="text-2xl font-bold">{totalAppts}</p>
          </CardContent>
        </Card>
        <Card className="bg-card border-border">
          <CardContent className="p-4">
            <div className="flex items-center gap-2 mb-1">
              <UserCheck size={16} className="text-green-600 dark:text-green-400" />
              <span className="text-xs text-muted-foreground">Confirmados</span>
            </div>
            <p className="text-2xl font-bold">{confirmedAppts}</p>
          </CardContent>
        </Card>
        <Card className="bg-card border-border">
          <CardContent className="p-4">
            <div className="flex items-center gap-2 mb-1">
              <TrendingUp size={16} className="text-yellow-600 dark:text-yellow-400" />
              <span className="text-xs text-muted-foreground">Concluídos</span>
            </div>
            <p className="text-2xl font-bold">{completedAppts}</p>
          </CardContent>
        </Card>
        <Card className="bg-card border-border">
          <CardContent className="p-4">
            <div className="flex items-center gap-2 mb-1">
              <Clock size={16} className="text-red-600 dark:text-red-400" />
              <span className="text-xs text-muted-foreground">Taxa Cancelamento</span>
            </div>
            <p className="text-2xl font-bold">{cancellationRate}%</p>
          </CardContent>
        </Card>
      </div>

      {/* Trend Chart */}
      <Card className="bg-card border-border">
        <CardContent className="p-5">
          <h3 className="font-semibold mb-4">Tendência de Agendamentos</h3>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={dailyTrend}>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                <XAxis dataKey="name" tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 11 }} />
                <YAxis tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 12 }} />
                <Tooltip contentStyle={{ backgroundColor: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: 8 }} />
                <Line type="monotone" dataKey="agendamentos" stroke="hsl(var(--primary))" strokeWidth={2} dot={{ r: 3 }} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Barber Performance */}
        <Card className="bg-card border-border">
          <CardContent className="p-5">
            <h3 className="font-semibold mb-4">Atendimentos por Profissional</h3>
            <div className="h-64">
              {barberStats.length > 0 ? (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={barberStats} layout="vertical">
                    <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                    <XAxis type="number" tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 12 }} />
                    <YAxis dataKey="name" type="category" tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 12 }} width={100} />
                    <Tooltip contentStyle={{ backgroundColor: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: 8 }} />
                    <Bar dataKey="value" fill="hsl(var(--primary))" radius={[0, 4, 4, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              ) : (
                <div className="h-full flex items-center justify-center text-muted-foreground text-sm">Sem dados</div>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Status Pie */}
        <Card className="bg-card border-border">
          <CardContent className="p-5">
            <h3 className="font-semibold mb-4">Distribuição por Status</h3>
            <div className="h-64">
              {statusDistribution.length > 0 ? (
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={statusDistribution} cx="50%" cy="45%" innerRadius={50} outerRadius={80} paddingAngle={3} dataKey="value">
                      {statusDistribution.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                    </Pie>
                    <Legend verticalAlign="bottom" iconType="circle" formatter={(v) => <span className="text-xs text-muted-foreground">{v}</span>} />
                    <Tooltip contentStyle={{ backgroundColor: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: 8 }} />
                  </PieChart>
                </ResponsiveContainer>
              ) : (
                <div className="h-full flex items-center justify-center text-muted-foreground text-sm">Sem dados</div>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Busiest Day */}
        <Card className="bg-card border-border">
          <CardContent className="p-5">
            <h3 className="font-semibold mb-4">Dia Mais Movimentado</h3>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={busiestDay}>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                  <XAxis dataKey="name" tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 12 }} />
                  <YAxis tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 12 }} />
                  <Tooltip contentStyle={{ backgroundColor: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: 8 }} />
                  <Bar dataKey="value" fill="#f59e0b" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        {/* Top Services */}
        <Card className="bg-card border-border">
          <CardContent className="p-5">
            <h3 className="font-semibold mb-4">Ranking de Serviços</h3>
            <div className="space-y-3">
              {serviceStats.length === 0 && <p className="text-sm text-muted-foreground">Sem dados</p>}
              {serviceStats.map((s, i) => (
                <div key={s.name} className="flex items-center justify-between bg-secondary/30 rounded-lg p-3">
                  <div className="flex items-center gap-3">
                    <span className="w-6 h-6 rounded-full bg-primary/20 flex items-center justify-center text-xs font-bold text-primary">{i + 1}</span>
                    <div>
                      <p className="font-medium text-sm">{s.name}</p>
                      <p className="text-xs text-muted-foreground">{s.count} agendamento(s)</p>
                    </div>
                  </div>
                  <span className="font-semibold text-sm text-primary">R$ {s.revenue.toFixed(2)}</span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
    </FeatureGate>
  );
};

export default AdminRelatorioGeralPage;
