import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { DollarSign, Users, TrendingDown, TrendingUp } from "lucide-react";
import {
  AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer
} from "recharts";

const OwnerRevenuePage = () => {
  const { data: barbershops, isLoading: loadingShops } = useQuery({
    queryKey: ["owner-revenue-shops"],
    queryFn: async () => {
      const { data } = await supabase.from("barbershops").select("*, plans(name, price)");
      return data || [];
    },
  });

  const { data: payments, isLoading: loadingPayments } = useQuery({
    queryKey: ["owner-revenue-payments"],
    queryFn: async () => {
      const { data } = await supabase
        .from("owner_payments")
        .select("amount, status, created_at")
        .eq("status", "paid")
        .order("created_at", { ascending: true });
      return data || [];
    },
  });

  const loading = loadingShops || loadingPayments;

  const shops = barbershops || [];
  const activeShops = shops.filter((s: any) => s.status === "active");
  const cancelledShops = shops.filter((s: any) => s.status === "canceled");
  const totalShops = shops.length;

  const mrr = activeShops.reduce((s: number, t: any) => {
    const price = (t.plans as any)?.price;
    return s + (Number(price) || 0);
  }, 0);

  const totalReceived = (payments || []).reduce((s: number, p: any) => s + Number(p.amount), 0);
  const churnRate = totalShops > 0 ? ((cancelledShops.length / totalShops) * 100).toFixed(1) : "0";

  // Monthly chart from payments
  const monthlyData = (() => {
    const months: Record<string, number> = {};
    (payments || []).forEach((p: any) => {
      const d = new Date(p.created_at);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
      months[key] = (months[key] || 0) + Number(p.amount);
    });

    // Generate last 6 months
    const now = new Date();
    const result: { name: string; receita: number }[] = [];
    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
      const label = d.toLocaleString("pt-BR", { month: "short" }).replace(".", "");
      result.push({ name: label.charAt(0).toUpperCase() + label.slice(1), receita: months[key] || 0 });
    }
    return result;
  })();

  if (loading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-8 w-48" />
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map(i => <Skeleton key={i} className="h-24" />)}
        </div>
        <Skeleton className="h-72" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">Receita / MRR</h1>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-2 mb-1">
              <DollarSign size={16} className="text-green-500" />
              <span className="text-xs text-muted-foreground">MRR Atual</span>
            </div>
            <p className="text-2xl font-bold">R$ {mrr.toFixed(2)}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-2 mb-1">
              <TrendingUp size={16} className="text-primary" />
              <span className="text-xs text-muted-foreground">Receita Total</span>
            </div>
            <p className="text-2xl font-bold">R$ {totalReceived.toFixed(2)}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-2 mb-1">
              <Users size={16} className="text-blue-500" />
              <span className="text-xs text-muted-foreground">Tenants Pagantes</span>
            </div>
            <p className="text-2xl font-bold">{activeShops.length}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-2 mb-1">
              <TrendingDown size={16} className="text-destructive" />
              <span className="text-xs text-muted-foreground">Churn Rate</span>
            </div>
            <p className="text-2xl font-bold">{churnRate}%</p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardContent className="p-5">
          <h3 className="font-semibold mb-4">Receita Mensal (últimos 6 meses)</h3>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={monthlyData}>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                <XAxis dataKey="name" tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 12 }} />
                <YAxis tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 12 }} />
                <Tooltip
                  contentStyle={{ backgroundColor: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: 8 }}
                  formatter={(v: number) => [`R$ ${v.toFixed(2)}`, "Receita"]}
                />
                <Area type="monotone" dataKey="receita" stroke="hsl(var(--primary))" fill="hsl(var(--primary))" fillOpacity={0.2} strokeWidth={2} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};

export default OwnerRevenuePage;
