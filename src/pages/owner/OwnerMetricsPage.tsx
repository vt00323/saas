import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import {
  DollarSign, Users, UserPlus, AlertTriangle, Ban, TrendingDown, TrendingUp, Activity, Store, Trophy
} from "lucide-react";
import {
  AreaChart, Area, BarChart, Bar, PieChart, Pie, Cell,
  XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend
} from "recharts";
import { subMonths, format, startOfMonth, isAfter } from "date-fns";

const STATUS_COLORS: Record<string, string> = {
  active: "hsl(142, 71%, 45%)",
  trial: "hsl(262, 83%, 58%)",
  past_due: "hsl(38, 92%, 50%)",
  blocked: "hsl(0, 84%, 60%)",
  canceled: "hsl(0, 0%, 45%)",
};

const OwnerMetricsPage = () => {
  const { data: barbershops, isLoading: l1 } = useQuery({
    queryKey: ["owner-metrics-shops"],
    queryFn: async () => {
      const { data } = await supabase.from("barbershops").select("*, plans(name, price)");
      return data || [];
    },
  });

  const { data: payments, isLoading: l2 } = useQuery({
    queryKey: ["owner-metrics-payments"],
    queryFn: async () => {
      const { data } = await supabase
        .from("owner_payments")
        .select("amount, status, created_at, barbershop_id")
        .eq("status", "paid")
        .order("created_at");
      return data || [];
    },
  });

  const { data: userBarbershops, isLoading: l3 } = useQuery({
    queryKey: ["owner-metrics-user-barbershops"],
    queryFn: async () => {
      const { data } = await supabase
        .from("user_barbershops")
        .select("barbershop_id, role");
      return data || [];
    },
  });

  const loading = l1 || l2 || l3;
  const shops = barbershops || [];
  const pays = payments || [];
  const ubs = userBarbershops || [];

  const now = new Date();
  const thirtyDaysAgo = subMonths(now, 1);

  const active = shops.filter((s: any) => s.status === "active");
  const pastDue = shops.filter((s: any) => s.status === "past_due");
  const blocked = shops.filter((s: any) => s.status === "blocked");
  const canceled = shops.filter((s: any) => s.status === "canceled");
  const newTenants = shops.filter((s: any) => isAfter(new Date(s.created_at), thirtyDaysAgo));

  const mrr = active.reduce((s: number, t: any) => s + (Number((t.plans as any)?.price) || 0), 0);
  const totalRevenue = pays.reduce((s: number, p: any) => s + Number(p.amount), 0);
  const churn = shops.length > 0 ? ((canceled.length / shops.length) * 100).toFixed(1) : "0";

  const cards = [
    { label: "MRR Atual", value: `R$ ${mrr.toFixed(2)}`, icon: DollarSign, color: "text-emerald-500" },
    { label: "Receita Total", value: `R$ ${totalRevenue.toFixed(2)}`, icon: TrendingUp, color: "text-primary" },
    { label: "Novos (30d)", value: newTenants.length, icon: UserPlus, color: "text-blue-500" },
    { label: "Ativos", value: active.length, icon: Users, color: "text-emerald-500" },
    { label: "Em Risco", value: pastDue.length, icon: AlertTriangle, color: "text-amber-500" },
    { label: "Bloqueados", value: blocked.length, icon: Ban, color: "text-red-500" },
    { label: "Churn", value: `${churn}%`, icon: TrendingDown, color: "text-red-400" },
  ];

  // MRR monthly growth
  const mrrMonthly = (() => {
    const result: { name: string; mrr: number }[] = [];
    for (let i = 5; i >= 0; i--) {
      const month = subMonths(now, i);
      const monthEnd = i === 0 ? now : startOfMonth(subMonths(now, i - 1));
      const monthLabel = format(month, "MMM").charAt(0).toUpperCase() + format(month, "MMM").slice(1);
      const monthPays = pays.filter((p: any) => {
        const d = new Date(p.created_at);
        return d >= startOfMonth(month) && d < monthEnd;
      });
      const total = monthPays.reduce((s: number, p: any) => s + Number(p.amount), 0);
      result.push({ name: monthLabel, mrr: total || (i === 0 ? mrr : 0) });
    }
    return result;
  })();

  // New tenants per month
  const newClientsMonthly = (() => {
    const result: { name: string; novos: number }[] = [];
    for (let i = 5; i >= 0; i--) {
      const month = subMonths(now, i);
      const monthStart = startOfMonth(month);
      const monthEnd = i === 0 ? now : startOfMonth(subMonths(now, i - 1));
      const label = format(month, "MMM").charAt(0).toUpperCase() + format(month, "MMM").slice(1);
      const count = shops.filter((s: any) => {
        const d = new Date(s.created_at);
        return d >= monthStart && d < monthEnd;
      }).length;
      result.push({ name: label, novos: count });
    }
    return result;
  })();

  // Status distribution
  const statusData = [
    { name: "Ativo", value: active.length, color: STATUS_COLORS.active },
    { name: "Trial", value: shops.filter((s: any) => s.status === "trial").length, color: STATUS_COLORS.trial },
    { name: "Em Atraso", value: pastDue.length, color: STATUS_COLORS.past_due },
    { name: "Bloqueado", value: blocked.length, color: STATUS_COLORS.blocked },
    { name: "Cancelado", value: canceled.length, color: STATUS_COLORS.canceled },
  ].filter(d => d.value > 0);

  // Top barbershops by revenue (owner_payments)
  const revenueByShop: Record<string, number> = {};
  pays.forEach((p: any) => {
    revenueByShop[p.barbershop_id] = (revenueByShop[p.barbershop_id] || 0) + Number(p.amount);
  });
  const topByRevenue = shops
    .map((s: any) => ({ id: s.id, name: s.name, revenue: revenueByShop[s.id] || 0 }))
    .sort((a: any, b: any) => b.revenue - a.revenue)
    .slice(0, 10);

  // Top barbershops by client count
  const clientsByShop: Record<string, number> = {};
  ubs.forEach((u: any) => {
    clientsByShop[u.barbershop_id] = (clientsByShop[u.barbershop_id] || 0) + 1;
  });
  const topByClients = shops
    .map((s: any) => ({ id: s.id, name: s.name, clients: clientsByShop[s.id] || 0 }))
    .sort((a: any, b: any) => b.clients - a.clients)
    .slice(0, 10);

  const medals = [Trophy, Trophy, Trophy];

  if (loading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-8 w-48" />
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {[1, 2, 3, 4, 5, 6, 7].map(i => <Skeleton key={i} className="h-24" />)}
        </div>
        <Skeleton className="h-72" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-2">
        <Activity className="h-5 w-5 text-primary" />
        <h1 className="text-2xl font-bold">Métricas SaaS</h1>
      </div>

      {/* Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
        {cards.map((c) => (
          <Card key={c.label} className="hover:border-primary/30 transition-colors">
            <CardContent className="pt-4 pb-3 px-4 flex items-center gap-3">
              <div className="p-2 rounded-lg bg-muted">
                <c.icon className={`h-4 w-4 ${c.color}`} />
              </div>
              <div>
                <p className="text-lg font-bold leading-none">{c.value}</p>
                <p className="text-[11px] text-muted-foreground mt-0.5">{c.label}</p>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Top Barbershops Rankings */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Top by Revenue */}
        <Card>
          <CardContent className="p-5">
            <div className="flex items-center gap-2 mb-4">
              <Store className="h-5 w-5 text-primary" />
              <h3 className="font-semibold">Barbearias que Mais Faturam</h3>
            </div>
            {topByRevenue.length === 0 ? (
              <p className="text-sm text-muted-foreground">Nenhum pagamento registrado.</p>
            ) : (
              <div className="space-y-3">
                {topByRevenue.map((s: any, i: number) => (
                  <div key={s.id} className="flex items-center gap-3">
                    <span className="flex w-6 items-center justify-center">{medals[i] ? (() => { const MedalIcon = medals[i]; return <MedalIcon className="h-4 w-4 text-primary" />; })() : <span className="text-xs font-semibold text-muted-foreground">{`${i + 1}º`}</span>}</span>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium truncate">{s.name}</p>
                    </div>
                    <span className="text-sm font-bold text-primary">R$ {s.revenue.toFixed(2)}</span>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Top by Clients */}
        <Card>
          <CardContent className="p-5">
            <div className="flex items-center gap-2 mb-4">
              <Trophy className="h-5 w-5 text-primary" />
              <h3 className="font-semibold">Barbearias com Mais Clientes</h3>
            </div>
            {topByClients.length === 0 ? (
              <p className="text-sm text-muted-foreground">Nenhum cliente registrado.</p>
            ) : (
              <div className="space-y-3">
                {topByClients.map((s: any, i: number) => (
                  <div key={s.id} className="flex items-center gap-3">
                    <span className="flex w-6 items-center justify-center">{medals[i] ? (() => { const MedalIcon = medals[i]; return <MedalIcon className="h-4 w-4 text-primary" />; })() : <span className="text-xs font-semibold text-muted-foreground">{`${i + 1}º`}</span>}</span>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium truncate">{s.name}</p>
                    </div>
                    <span className="text-sm font-bold text-primary">{s.clients} membros</span>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* MRR Growth */}
        <Card>
          <CardContent className="p-5">
            <h3 className="font-semibold mb-4">Crescimento MRR (6 meses)</h3>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={mrrMonthly}>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                  <XAxis dataKey="name" tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 12 }} />
                  <YAxis tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 12 }} />
                  <Tooltip
                    contentStyle={{ backgroundColor: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: 8 }}
                    formatter={(v: number) => [`R$ ${v.toFixed(2)}`, "MRR"]}
                  />
                  <Area type="monotone" dataKey="mrr" stroke="hsl(var(--primary))" fill="hsl(var(--primary))" fillOpacity={0.2} strokeWidth={2} />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        {/* New Tenants */}
        <Card>
          <CardContent className="p-5">
            <h3 className="font-semibold mb-4">Novos Tenants por Mês</h3>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={newClientsMonthly}>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                  <XAxis dataKey="name" tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 12 }} />
                  <YAxis tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 12 }} allowDecimals={false} />
                  <Tooltip
                    contentStyle={{ backgroundColor: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: 8 }}
                  />
                  <Bar dataKey="novos" fill="hsl(var(--primary))" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        {/* Status Distribution */}
        <Card className="lg:col-span-2">
          <CardContent className="p-5">
            <h3 className="font-semibold mb-4">Distribuição de Tenants</h3>
            <div className="h-96">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={statusData}
                    cx="50%"
                    cy="45%"
                    innerRadius={55}
                    outerRadius={90}
                    paddingAngle={4}
                    dataKey="value"
                    label={false}
                  >
                    {statusData.map((entry, index) => (
                      <Cell key={index} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip
                    contentStyle={{ backgroundColor: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: 8 }}
                  />
                  <Legend
                    verticalAlign="bottom"
                    align="center"
                    iconType="circle"
                    formatter={(value: string) => {
                      const item = statusData.find(d => d.name === value);
                      return <span className="text-sm font-medium text-foreground">{value}: {item?.value ?? 0}</span>;
                    }}
                  />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

export default OwnerMetricsPage;
