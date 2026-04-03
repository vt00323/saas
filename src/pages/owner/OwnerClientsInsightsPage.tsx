import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Users, Search, DollarSign, Calendar, TrendingUp } from "lucide-react";
import { format, differenceInDays } from "date-fns";

type ClientRow = {
  user_id: string;
  full_name: string;
  phone: string | null;
  barbershop_name: string;
  barbershop_id: string;
  total_appointments: number;
  total_spent: number;
  last_visit: string | null;
  frequency_days: number | null;
};

const OwnerClientsInsightsPage = () => {
  const [clients, setClients] = useState<ClientRow[]>([]);
  const [barbershops, setBarbershops] = useState<{ id: string; name: string }[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [shopFilter, setShopFilter] = useState("all");
  const [sortBy, setSortBy] = useState<"spent" | "visits" | "recent">("spent");

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      // Get all barbershops
      const { data: shops } = await supabase.from("barbershops").select("id, name").eq("is_active", true);
      setBarbershops(shops || []);
      const shopMap = new Map((shops || []).map(s => [s.id, s.name]));

      // Get user_barbershops with client role
      const { data: links } = await supabase.from("user_barbershops").select("user_id, barbershop_id, role");
      if (!links || links.length === 0) { setClients([]); setLoading(false); return; }

      // Get profiles
      const userIds = [...new Set(links.map(l => l.user_id))];
      const { data: profiles } = await supabase.from("profiles").select("user_id, full_name, phone").in("user_id", userIds.slice(0, 500));
      const profileMap = new Map((profiles || []).map(p => [p.user_id, p]));

      // Get appointments for spending and visit data
      const { data: appointments } = await supabase
        .from("appointments")
        .select("user_id, appointment_date, barbershop_id, service_id, status")
        .in("user_id", userIds.slice(0, 500))
        .in("status", ["confirmed", "completed", "finalizado"]);

      // Get services for pricing
      const serviceIds = [...new Set((appointments || []).map(a => a.service_id))];
      const { data: services } = serviceIds.length > 0
        ? await supabase.from("services").select("id, price").in("id", serviceIds.slice(0, 200))
        : { data: [] };
      const priceMap = new Map((services || []).map(s => [s.id, Number(s.price)]));

      // Build client data per user+barbershop
      const clientMap = new Map<string, ClientRow>();

      for (const link of links) {
        if (link.role !== "client") continue;
        const key = `${link.user_id}_${link.barbershop_id}`;
        const profile = profileMap.get(link.user_id);
        if (!profile) continue;

        const userAppts = (appointments || [])
          .filter(a => a.user_id === link.user_id && a.barbershop_id === link.barbershop_id)
          .sort((a, b) => b.appointment_date.localeCompare(a.appointment_date));

        const totalSpent = userAppts.reduce((s, a) => s + (priceMap.get(a.service_id) || 0), 0);
        const lastVisit = userAppts[0]?.appointment_date || null;

        // Calculate average frequency
        let frequency: number | null = null;
        if (userAppts.length >= 2) {
          const dates = userAppts.map(a => new Date(a.appointment_date));
          const totalDays = differenceInDays(dates[0], dates[dates.length - 1]);
          frequency = Math.round(totalDays / (dates.length - 1));
        }

        clientMap.set(key, {
          user_id: link.user_id,
          full_name: profile.full_name || "Sem nome",
          phone: profile.phone,
          barbershop_name: shopMap.get(link.barbershop_id) || "—",
          barbershop_id: link.barbershop_id,
          total_appointments: userAppts.length,
          total_spent: totalSpent,
          last_visit: lastVisit,
          frequency_days: frequency,
        });
      }

      setClients(Array.from(clientMap.values()));
    } catch {
      console.error("Erro ao carregar clientes");
    } finally {
      setLoading(false);
    }
  };

  const filtered = clients
    .filter(c => {
      const matchSearch = c.full_name.toLowerCase().includes(search.toLowerCase()) ||
        (c.phone || "").includes(search);
      const matchShop = shopFilter === "all" || c.barbershop_id === shopFilter;
      return matchSearch && matchShop;
    })
    .sort((a, b) => {
      if (sortBy === "spent") return b.total_spent - a.total_spent;
      if (sortBy === "visits") return b.total_appointments - a.total_appointments;
      if (sortBy === "recent") return (b.last_visit || "").localeCompare(a.last_visit || "");
      return 0;
    });

  const totalClients = clients.length;
  const totalRevenue = clients.reduce((s, c) => s + c.total_spent, 0);
  const avgSpent = totalClients > 0 ? totalRevenue / totalClients : 0;
  const activeClients = clients.filter(c => {
    if (!c.last_visit) return false;
    return differenceInDays(new Date(), new Date(c.last_visit)) <= 30;
  }).length;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold flex items-center gap-2">
          <Users className="h-6 w-6" /> Clientes — Insights
        </h1>
        <p className="text-sm text-muted-foreground">Análise de clientes de todas as barbearias</p>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <Card>
          <CardContent className="pt-4 pb-3 px-4 flex items-center gap-3">
            <div className="p-2 rounded-lg bg-muted"><Users className="h-4 w-4 text-primary" /></div>
            <div>
              <p className="text-lg font-bold">{totalClients}</p>
              <p className="text-[11px] text-muted-foreground">Total Clientes</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4 pb-3 px-4 flex items-center gap-3">
            <div className="p-2 rounded-lg bg-muted"><DollarSign className="h-4 w-4 text-emerald-500" /></div>
            <div>
              <p className="text-lg font-bold">R$ {totalRevenue.toFixed(0)}</p>
              <p className="text-[11px] text-muted-foreground">Receita Total</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4 pb-3 px-4 flex items-center gap-3">
            <div className="p-2 rounded-lg bg-muted"><TrendingUp className="h-4 w-4 text-blue-500" /></div>
            <div>
              <p className="text-lg font-bold">R$ {avgSpent.toFixed(0)}</p>
              <p className="text-[11px] text-muted-foreground">Ticket Médio</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4 pb-3 px-4 flex items-center gap-3">
            <div className="p-2 rounded-lg bg-muted"><Calendar className="h-4 w-4 text-amber-500" /></div>
            <div>
              <p className="text-lg font-bold">{activeClients}</p>
              <p className="text-[11px] text-muted-foreground">Ativos (30d)</p>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Filters */}
      <Card>
        <div className="p-4 pb-3 border-b border-border">
          <div className="flex flex-col sm:flex-row gap-2">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input placeholder="Buscar por nome ou telefone..." value={search} onChange={(e) => setSearch(e.target.value)} className="pl-9" />
            </div>
            <Select value={shopFilter} onValueChange={setShopFilter}>
              <SelectTrigger className="w-full sm:w-48"><SelectValue placeholder="Barbearia" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todas</SelectItem>
                {barbershops.map(s => <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>)}
              </SelectContent>
            </Select>
            <Select value={sortBy} onValueChange={(v) => setSortBy(v as any)}>
              <SelectTrigger className="w-full sm:w-40"><SelectValue placeholder="Ordenar" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="spent">Maior Gasto</SelectItem>
                <SelectItem value="visits">Mais Visitas</SelectItem>
                <SelectItem value="recent">Mais Recente</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        <div className="p-0">
          {loading ? (
            <div className="p-4 space-y-3">{Array.from({ length: 8 }).map((_, i) => <Skeleton key={i} className="h-12 w-full" />)}</div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Cliente</TableHead>
                    <TableHead>Barbearia</TableHead>
                    <TableHead className="text-center">Visitas</TableHead>
                    <TableHead className="text-center">Total Gasto</TableHead>
                    <TableHead className="text-center">Frequência</TableHead>
                    <TableHead>Última Visita</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filtered.map((c, i) => (
                    <TableRow key={`${c.user_id}_${c.barbershop_id}`}>
                      <TableCell>
                        <div>
                          <span className="font-medium">{c.full_name}</span>
                          <span className="block text-xs text-muted-foreground">{c.phone || "—"}</span>
                        </div>
                      </TableCell>
                      <TableCell className="text-sm">{c.barbershop_name}</TableCell>
                      <TableCell className="text-center">
                        <Badge variant="outline" className="text-xs">{c.total_appointments}</Badge>
                      </TableCell>
                      <TableCell className="text-center font-medium text-emerald-500">
                        R$ {c.total_spent.toFixed(0)}
                      </TableCell>
                      <TableCell className="text-center text-sm text-muted-foreground">
                        {c.frequency_days ? `a cada ${c.frequency_days}d` : "—"}
                      </TableCell>
                      <TableCell className="text-sm">
                        {c.last_visit ? format(new Date(c.last_visit), "dd/MM/yyyy") : "—"}
                      </TableCell>
                    </TableRow>
                  ))}
                  {filtered.length === 0 && (
                    <TableRow><TableCell colSpan={6} className="text-center text-muted-foreground py-8">Nenhum cliente encontrado.</TableCell></TableRow>
                  )}
                </TableBody>
              </Table>
            </div>
          )}
        </div>
      </Card>
    </div>
  );
};

export default OwnerClientsInsightsPage;
