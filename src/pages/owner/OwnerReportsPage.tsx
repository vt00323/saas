import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { BarChart3, DollarSign, Users, Scissors, Calendar } from "lucide-react";
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, PieChart, Pie, Cell, Legend
} from "recharts";
import { format, subDays, startOfMonth, startOfWeek, subMonths } from "date-fns";

const COLORS = [
  "hsl(var(--primary))", "hsl(142, 71%, 45%)", "hsl(38, 92%, 50%)",
  "hsl(262, 83%, 58%)", "hsl(0, 84%, 60%)", "hsl(200, 80%, 50%)",
  "hsl(170, 60%, 45%)", "hsl(300, 50%, 55%)",
];

const OwnerReportsPage = () => {
  const [period, setPeriod] = useState("month");
  const [shopFilter, setShopFilter] = useState("all");
  const [loading, setLoading] = useState(true);
  const [barbershops, setBarbershops] = useState<{ id: string; name: string }[]>([]);

  // Data
  const [revenueByBarber, setRevenueByBarber] = useState<{ name: string; receita: number; atendimentos: number }[]>([]);
  const [revenueByService, setRevenueByService] = useState<{ name: string; receita: number; count: number }[]>([]);
  const [revenueByShop, setRevenueByShop] = useState<{ name: string; value: number }[]>([]);
  const [transactions, setTransactions] = useState<any[]>([]);
  const [totals, setTotals] = useState({ revenue: 0, appointments: 0, avgTicket: 0 });

  useEffect(() => { fetchData(); }, [period, shopFilter]);

  const getDateRange = () => {
    const now = new Date();
    switch (period) {
      case "today": return subDays(now, 0).toISOString().split("T")[0];
      case "week": return format(startOfWeek(now, { weekStartsOn: 1 }), "yyyy-MM-dd");
      case "month": return format(startOfMonth(now), "yyyy-MM-dd");
      case "3months": return format(subMonths(now, 3), "yyyy-MM-dd");
      case "year": return format(subMonths(now, 12), "yyyy-MM-dd");
      default: return format(startOfMonth(now), "yyyy-MM-dd");
    }
  };

  const fetchData = async () => {
    setLoading(true);
    try {
      const dateFrom = getDateRange();

      // Get barbershops
      const { data: shops } = await supabase.from("barbershops").select("id, name").eq("is_active", true);
      setBarbershops(shops || []);
      const shopMap = new Map((shops || []).map(s => [s.id, s.name]));

      // Get comandas (closed) within period
      let comandaQuery = supabase
        .from("comandas")
        .select("id, total, barber_id, barbershop_id, closed_at, created_at, client_name, payment_method")
        .eq("status", "fechada")
        .gte("created_at", dateFrom);
      if (shopFilter !== "all") comandaQuery = comandaQuery.eq("barbershop_id", shopFilter);

      const { data: comandas } = await comandaQuery.order("created_at", { ascending: false });

      // Get comanda items for service breakdown
      const comandaIds = (comandas || []).map(c => c.id);
      let items: any[] = [];
      if (comandaIds.length > 0) {
        const { data } = await supabase.from("comanda_items").select("comanda_id, item_name, item_type, subtotal, quantity").in("comanda_id", comandaIds.slice(0, 500));
        items = data || [];
      }

      // Revenue by barber
      const barberRevMap: Record<string, { revenue: number; count: number }> = {};
      (comandas || []).forEach(c => {
        if (c.barber_id) {
          if (!barberRevMap[c.barber_id]) barberRevMap[c.barber_id] = { revenue: 0, count: 0 };
          barberRevMap[c.barber_id].revenue += Number(c.total);
          barberRevMap[c.barber_id].count += 1;
        }
      });
      const barberIds = Object.keys(barberRevMap);
      if (barberIds.length > 0) {
        const { data: barbers } = await supabase.from("barbers").select("id, name").in("id", barberIds.slice(0, 50));
        const barberMap = new Map((barbers || []).map(b => [b.id, b.name]));
        setRevenueByBarber(
          Object.entries(barberRevMap)
            .map(([id, d]) => ({ name: barberMap.get(id) || "Barbeiro", receita: d.revenue, atendimentos: d.count }))
            .sort((a, b) => b.receita - a.receita)
        );
      } else {
        setRevenueByBarber([]);
      }

      // Revenue by service (from comanda_items)
      const serviceRevMap: Record<string, { revenue: number; count: number }> = {};
      items.filter(i => i.item_type === "service").forEach(i => {
        if (!serviceRevMap[i.item_name]) serviceRevMap[i.item_name] = { revenue: 0, count: 0 };
        serviceRevMap[i.item_name].revenue += Number(i.subtotal);
        serviceRevMap[i.item_name].count += Number(i.quantity);
      });
      setRevenueByService(
        Object.entries(serviceRevMap)
          .map(([name, d]) => ({ name, receita: d.revenue, count: d.count }))
          .sort((a, b) => b.receita - a.receita)
          .slice(0, 10)
      );

      // Revenue by shop
      const shopRevMap: Record<string, number> = {};
      (comandas || []).forEach(c => {
        const name = shopMap.get(c.barbershop_id) || "—";
        shopRevMap[name] = (shopRevMap[name] || 0) + Number(c.total);
      });
      setRevenueByShop(Object.entries(shopRevMap).map(([name, value]) => ({ name, value })).sort((a, b) => b.value - a.value));

      // Transactions (last 20)
      setTransactions((comandas || []).slice(0, 20));

      // Totals
      const totalRevenue = (comandas || []).reduce((s, c) => s + Number(c.total), 0);
      const totalAppts = (comandas || []).length;
      setTotals({
        revenue: totalRevenue,
        appointments: totalAppts,
        avgTicket: totalAppts > 0 ? totalRevenue / totalAppts : 0,
      });
    } catch {
      console.error("Erro ao carregar relatórios");
    } finally {
      setLoading(false);
    }
  };

  const tooltipStyle = {
    backgroundColor: "hsl(var(--card))",
    border: "1px solid hsl(var(--border))",
    borderRadius: 8,
    fontSize: 12,
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <BarChart3 className="h-6 w-6" /> Relatórios Financeiros
          </h1>
          <p className="text-sm text-muted-foreground">Visão detalhada de receita e performance</p>
        </div>
        <div className="flex gap-2">
          <Select value={period} onValueChange={setPeriod}>
            <SelectTrigger className="w-36"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="today">Hoje</SelectItem>
              <SelectItem value="week">Esta Semana</SelectItem>
              <SelectItem value="month">Este Mês</SelectItem>
              <SelectItem value="3months">3 Meses</SelectItem>
              <SelectItem value="year">12 Meses</SelectItem>
            </SelectContent>
          </Select>
          <Select value={shopFilter} onValueChange={setShopFilter}>
            <SelectTrigger className="w-48"><SelectValue placeholder="Barbearia" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todas</SelectItem>
              {barbershops.map(s => <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* Summary */}
      {loading ? (
        <div className="grid grid-cols-3 gap-3">{[1, 2, 3].map(i => <Skeleton key={i} className="h-20" />)}</div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <Card>
            <CardContent className="pt-4 pb-3 px-4 flex items-center gap-3">
              <div className="p-2 rounded-lg bg-muted"><DollarSign className="h-5 w-5 text-emerald-500" /></div>
              <div>
                <p className="text-2xl font-bold">R$ {totals.revenue.toFixed(2)}</p>
                <p className="text-xs text-muted-foreground">Receita Total</p>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-4 pb-3 px-4 flex items-center gap-3">
              <div className="p-2 rounded-lg bg-muted"><Calendar className="h-5 w-5 text-primary" /></div>
              <div>
                <p className="text-2xl font-bold">{totals.appointments}</p>
                <p className="text-xs text-muted-foreground">Atendimentos</p>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-4 pb-3 px-4 flex items-center gap-3">
              <div className="p-2 rounded-lg bg-muted"><Scissors className="h-5 w-5 text-amber-500" /></div>
              <div>
                <p className="text-2xl font-bold">R$ {totals.avgTicket.toFixed(2)}</p>
                <p className="text-xs text-muted-foreground">Ticket Médio</p>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {!loading && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Revenue by Barber */}
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-semibold flex items-center gap-2">
                <Users className="h-4 w-4 text-primary" /> Receita por Barbeiro
              </CardTitle>
            </CardHeader>
            <CardContent>
              {revenueByBarber.length === 0 ? (
                <p className="text-sm text-muted-foreground text-center py-8">Sem dados no período</p>
              ) : (
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={revenueByBarber}>
                      <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                      <XAxis dataKey="name" tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 10 }} />
                      <YAxis tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 10 }} />
                      <Tooltip contentStyle={tooltipStyle} formatter={(v: number) => [`R$ ${v.toFixed(2)}`, "Receita"]} />
                      <Bar dataKey="receita" fill="hsl(var(--primary))" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Revenue by Service */}
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-semibold flex items-center gap-2">
                <Scissors className="h-4 w-4 text-emerald-500" /> Receita por Serviço
              </CardTitle>
            </CardHeader>
            <CardContent>
              {revenueByService.length === 0 ? (
                <p className="text-sm text-muted-foreground text-center py-8">Sem dados no período</p>
              ) : (
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={revenueByService} layout="vertical">
                      <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                      <XAxis type="number" tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 10 }} />
                      <YAxis dataKey="name" type="category" width={120} tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 10 }} />
                      <Tooltip contentStyle={tooltipStyle} formatter={(v: number) => [`R$ ${v.toFixed(2)}`, "Receita"]} />
                      <Bar dataKey="receita" fill="hsl(142, 71%, 45%)" radius={[0, 4, 4, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Revenue by Shop (Pie) */}
          {revenueByShop.length > 1 && (
            <Card className="lg:col-span-2">
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-semibold flex items-center gap-2">
                  <DollarSign className="h-4 w-4 text-emerald-500" /> Receita por Barbearia
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie data={revenueByShop} cx="50%" cy="50%" innerRadius={50} outerRadius={90} paddingAngle={3} dataKey="value"
                        label={({ name, value }) => `${name}: R$${value.toFixed(0)}`}>
                        {revenueByShop.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                      </Pie>
                      <Tooltip formatter={(v: number) => [`R$ ${v.toFixed(2)}`, "Receita"]} />
                      <Legend />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
              </CardContent>
            </Card>
          )}
        </div>
      )}

      {/* Recent Transactions */}
      {!loading && transactions.length > 0 && (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-semibold">Últimas Transações</CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Data</TableHead>
                    <TableHead>Cliente</TableHead>
                    <TableHead>Pagamento</TableHead>
                    <TableHead className="text-right">Valor</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {transactions.map(t => (
                    <TableRow key={t.id}>
                      <TableCell className="text-sm">{format(new Date(t.created_at), "dd/MM HH:mm")}</TableCell>
                      <TableCell className="font-medium text-sm">{t.client_name}</TableCell>
                      <TableCell>
                        <Badge variant="outline" className="text-xs capitalize">{t.payment_method || "—"}</Badge>
                      </TableCell>
                      <TableCell className="text-right font-bold text-emerald-500">R$ {Number(t.total).toFixed(2)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
};

export default OwnerReportsPage;
