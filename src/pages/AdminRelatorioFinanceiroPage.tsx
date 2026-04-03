import { useState, useEffect, useMemo } from "react";
import FeatureGate from "@/components/admin/FeatureGate";
import { supabase } from "@/integrations/supabase/client";
import { useTenant } from "@/contexts/TenantContext";
import { Card, CardContent } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import {
  DollarSign, TrendingUp, TrendingDown, ArrowUpRight, ArrowDownRight,
  Wallet, Receipt, CreditCard
} from "lucide-react";
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, PieChart, Pie, Cell, Legend, LineChart, Line, AreaChart, Area
} from "recharts";

const COLORS = ["hsl(var(--primary))", "#f59e0b", "#10b981", "#8b5cf6", "#ef4444", "#06b6d4"];

const AdminRelatorioFinanceiroPage = () => {
  const { barbershopId } = useTenant();
  const [appointments, setAppointments] = useState<any[]>([]);
  const [comandas, setComandas] = useState<any[]>([]);
  const [financialAccounts, setFinancialAccounts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [period, setPeriod] = useState("month");

  useEffect(() => {
    if (!barbershopId) return;
    const load = async () => {
      const [apptRes, comandaRes, finRes] = await Promise.all([
        supabase.from("appointments").select("*, barbers(name), services(name, price)").eq("barbershop_id", barbershopId).order("appointment_date", { ascending: false }).limit(500),
        supabase.from("comandas").select("*").eq("barbershop_id", barbershopId).eq("status", "fechada").order("closed_at", { ascending: false }).limit(500),
        supabase.from("financial_accounts").select("*").eq("barbershop_id", barbershopId).order("due_date", { ascending: false }).limit(500),
      ]);
      setAppointments(apptRes.data || []);
      setComandas(comandaRes.data || []);
      setFinancialAccounts(finRes.data || []);
      setLoading(false);
    };
    load();
  }, [barbershopId]);

  const now = new Date();

  const filterByPeriod = (dateStr: string) => {
    const d = new Date(dateStr);
    if (period === "week") {
      const weekAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
      return d >= weekAgo;
    }
    if (period === "month") return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
    return d.getFullYear() === now.getFullYear();
  };

  const filteredAppts = useMemo(() => appointments.filter(a => filterByPeriod(a.appointment_date)), [appointments, period]);
  const filteredComandas = useMemo(() => comandas.filter(c => c.closed_at && filterByPeriod(c.closed_at)), [comandas, period]);
  const filteredPayables = useMemo(() => financialAccounts.filter(f => f.type === "payable" && filterByPeriod(f.due_date)), [financialAccounts, period]);
  const filteredReceivables = useMemo(() => financialAccounts.filter(f => f.type === "receivable" && filterByPeriod(f.due_date)), [financialAccounts, period]);

  // Revenue from appointments
  const revenueAppts = useMemo(() => filteredAppts.reduce((s, a) => s + (Number(a.services?.price) || 0), 0), [filteredAppts]);
  // Revenue from comandas
  const revenueComandas = useMemo(() => filteredComandas.reduce((s, c) => s + Number(c.total), 0), [filteredComandas]);
  const totalRevenue = revenueAppts + revenueComandas;

  // Expenses (paid payables)
  const totalExpenses = useMemo(() => filteredPayables.filter(f => f.status === "pago").reduce((s, f) => s + Number(f.amount), 0), [filteredPayables]);
  const pendingExpenses = useMemo(() => filteredPayables.filter(f => f.status === "pendente").reduce((s, f) => s + Number(f.amount), 0), [filteredPayables]);

  // Receivables
  const totalReceived = useMemo(() => filteredReceivables.filter(f => f.status === "pago").reduce((s, f) => s + Number(f.amount), 0), [filteredReceivables]);
  const pendingReceivables = useMemo(() => filteredReceivables.filter(f => f.status === "pendente").reduce((s, f) => s + Number(f.amount), 0), [filteredReceivables]);

  const profit = totalRevenue + totalReceived - totalExpenses;

  // Payment methods distribution from comandas
  const paymentDistribution = useMemo(() => {
    const counts: Record<string, number> = {};
    filteredComandas.forEach(c => {
      const m = c.payment_method || "Não informado";
      counts[m] = (counts[m] || 0) + Number(c.total);
    });
    return Object.entries(counts).map(([name, value]) => ({ name, value }));
  }, [filteredComandas]);

  // Revenue by barber
  const revenueByBarber = useMemo(() => {
    const counts: Record<string, number> = {};
    filteredAppts.forEach(a => {
      const name = a.barbers?.name || "Sem profissional";
      counts[name] = (counts[name] || 0) + (Number(a.services?.price) || 0);
    });
    return Object.entries(counts)
      .map(([name, value]) => ({ name, value }))
      .sort((a, b) => b.value - a.value);
  }, [filteredAppts]);

  // Monthly revenue trend
  const monthlyRevenue = useMemo(() => {
    const months: { name: string; receita: number; despesa: number }[] = [];
    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const monthName = d.toLocaleString("pt-BR", { month: "short" }).replace(".", "");

      const mAppts = appointments.filter(a => {
        const ad = new Date(a.appointment_date);
        return ad.getMonth() === d.getMonth() && ad.getFullYear() === d.getFullYear();
      });
      const receita = mAppts.reduce((s, a) => s + (Number(a.services?.price) || 0), 0);

      const mExpenses = financialAccounts.filter(f => {
        if (f.type !== "payable" || f.status !== "pago") return false;
        const fd = new Date(f.due_date);
        return fd.getMonth() === d.getMonth() && fd.getFullYear() === d.getFullYear();
      });
      const despesa = mExpenses.reduce((s, f) => s + Number(f.amount), 0);

      months.push({ name: monthName.charAt(0).toUpperCase() + monthName.slice(1), receita, despesa });
    }
    return months;
  }, [appointments, financialAccounts]);

  // Expense categories
  const expenseCategories = useMemo(() => {
    const counts: Record<string, number> = {};
    filteredPayables.filter(f => f.status === "pago").forEach(f => {
      const cat = f.category || "Outros";
      counts[cat] = (counts[cat] || 0) + Number(f.amount);
    });
    return Object.entries(counts).map(([name, value]) => ({ name, value })).sort((a, b) => b.value - a.value);
  }, [filteredPayables]);

  if (loading) return <div className="flex items-center justify-center h-64 text-muted-foreground">Carregando...</div>;

  return (
    <FeatureGate feature="reports" planName="Pro">
    <div className="space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-4">
        <div>
          <h1 className="text-2xl font-bold">Relatório Financeiro</h1>
          <p className="text-muted-foreground text-sm">Análise detalhada de receitas, despesas e lucro.</p>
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
              <TrendingUp size={16} className="text-green-600 dark:text-green-400" />
              <span className="text-xs text-muted-foreground">Receita Total</span>
            </div>
            <p className="text-xl font-bold text-green-600 dark:text-green-400">R$ {totalRevenue.toFixed(2)}</p>
          </CardContent>
        </Card>
        <Card className="bg-card border-border">
          <CardContent className="p-4">
            <div className="flex items-center gap-2 mb-1">
              <TrendingDown size={16} className="text-red-600 dark:text-red-400" />
              <span className="text-xs text-muted-foreground">Despesas Pagas</span>
            </div>
            <p className="text-xl font-bold text-red-600 dark:text-red-400">R$ {totalExpenses.toFixed(2)}</p>
          </CardContent>
        </Card>
        <Card className="bg-card border-border">
          <CardContent className="p-4">
            <div className="flex items-center gap-2 mb-1">
              <Wallet size={16} className="text-primary" />
              <span className="text-xs text-muted-foreground">Lucro Líquido</span>
            </div>
            <p className={`text-xl font-bold ${profit >= 0 ? "text-green-600 dark:text-green-400" : "text-red-600 dark:text-red-400"}`}>R$ {profit.toFixed(2)}</p>
          </CardContent>
        </Card>
        <Card className="bg-card border-border">
          <CardContent className="p-4">
            <div className="flex items-center gap-2 mb-1">
              <Receipt size={16} className="text-yellow-600 dark:text-yellow-400" />
              <span className="text-xs text-muted-foreground">Pendente</span>
            </div>
            <p className="text-xl font-bold text-yellow-600 dark:text-yellow-400">R$ {(pendingExpenses + pendingReceivables).toFixed(2)}</p>
          </CardContent>
        </Card>
      </div>

      {/* Revenue vs Expenses Chart */}
      <Card className="bg-card border-border">
        <CardContent className="p-5">
          <h3 className="font-semibold mb-4">Receita vs Despesas (últimos 6 meses)</h3>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={monthlyRevenue}>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                <XAxis dataKey="name" tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 12 }} />
                <YAxis tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 12 }} />
                <Tooltip
                  contentStyle={{ backgroundColor: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: 8 }}
                  formatter={(value: number, name: string) => [`R$ ${value.toFixed(2)}`, name === "receita" ? "Receita" : "Despesas"]}
                />
                <Legend formatter={(v) => v === "receita" ? "Receita" : "Despesas"} />
                <Bar dataKey="receita" fill="#10b981" radius={[4, 4, 0, 0]} />
                <Bar dataKey="despesa" fill="#ef4444" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Payment Methods */}
        <Card className="bg-card border-border">
          <CardContent className="p-5">
            <h3 className="font-semibold mb-4">Formas de Pagamento (Comandas)</h3>
            <div className="h-64">
              {paymentDistribution.length > 0 ? (
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={paymentDistribution} cx="50%" cy="45%" innerRadius={50} outerRadius={80} paddingAngle={3} dataKey="value">
                      {paymentDistribution.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                    </Pie>
                    <Legend verticalAlign="bottom" iconType="circle" formatter={(v) => <span className="text-xs text-muted-foreground">{v}</span>} />
                    <Tooltip contentStyle={{ backgroundColor: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: 8 }} formatter={(v: number) => [`R$ ${v.toFixed(2)}`]} />
                  </PieChart>
                </ResponsiveContainer>
              ) : (
                <div className="h-full flex items-center justify-center text-muted-foreground text-sm">Sem dados</div>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Revenue by Barber */}
        <Card className="bg-card border-border">
          <CardContent className="p-5">
            <h3 className="font-semibold mb-4">Faturamento por Profissional</h3>
            <div className="h-64">
              {revenueByBarber.length > 0 ? (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={revenueByBarber} layout="vertical">
                    <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                    <XAxis type="number" tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 12 }} />
                    <YAxis dataKey="name" type="category" tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 12 }} width={100} />
                    <Tooltip contentStyle={{ backgroundColor: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: 8 }} formatter={(v: number) => [`R$ ${v.toFixed(2)}`, "Faturamento"]} />
                    <Bar dataKey="value" fill="hsl(var(--primary))" radius={[0, 4, 4, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              ) : (
                <div className="h-full flex items-center justify-center text-muted-foreground text-sm">Sem dados</div>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Expense Categories */}
        <Card className="bg-card border-border lg:col-span-2">
          <CardContent className="p-5">
            <h3 className="font-semibold mb-4">Despesas por Categoria</h3>
            {expenseCategories.length === 0 ? (
              <p className="text-sm text-muted-foreground">Nenhuma despesa paga no período</p>
            ) : (
              <div className="space-y-3">
                {expenseCategories.map(cat => {
                  const pct = totalExpenses > 0 ? (cat.value / totalExpenses * 100) : 0;
                  return (
                    <div key={cat.name} className="space-y-1">
                      <div className="flex justify-between text-sm">
                        <span>{cat.name}</span>
                        <span className="font-semibold">R$ {cat.value.toFixed(2)} ({pct.toFixed(0)}%)</span>
                      </div>
                      <div className="h-2 bg-secondary rounded-full overflow-hidden">
                        <div className="h-full bg-red-400 rounded-full" style={{ width: `${pct}%` }} />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
    </FeatureGate>
  );
};

export default AdminRelatorioFinanceiroPage;
