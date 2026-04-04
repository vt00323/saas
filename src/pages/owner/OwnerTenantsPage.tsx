import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { TenantStatusBadge } from "@/components/owner/TenantStatusBadge";
import { Skeleton } from "@/components/ui/skeleton";
import { Building2, Search, Eye, CheckCircle } from "lucide-react";
import { toast } from "sonner";
import { format } from "date-fns";

type Tenant = {
  id: string;
  name: string;
  slug: string;
  status: string;
  plan: string;
  plan_id: string | null;
  trial_ends_at: string | null;
  billing_due_date: string | null;
  created_at: string;
  is_active: boolean;
};

const OwnerTenantsPage = () => {
  const [tenants, setTenants] = useState<Tenant[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [approvingId, setApprovingId] = useState<string | null>(null);
  const navigate = useNavigate();

  useEffect(() => {
    const fetchTenants = async () => {
      const { data } = await supabase
        .from("barbershops")
        .select("id, name, slug, status, plan, plan_id, trial_ends_at, billing_due_date, created_at, is_active, plans(name)")
        .order("created_at", { ascending: false });
      setTenants((data as Tenant[]) || []);
      setLoading(false);
    };
    fetchTenants();
  }, []);

  const filtered = tenants.filter((t) => {
    const matchSearch = t.name.toLowerCase().includes(search.toLowerCase()) || t.slug.toLowerCase().includes(search.toLowerCase());
    const matchStatus = statusFilter === "all" || t.status === statusFilter;
    return matchSearch && matchStatus;
  });

  const handleApprove = async (tenantId: string, tenantName: string) => {
    setApprovingId(tenantId);
    try {
      const { error } = await supabase
        .from("barbershops")
        .update({ status: "active" })
        .eq("id", tenantId);
      if (error) throw error;
      setTenants((prev) => prev.map((t) => t.id === tenantId ? { ...t, status: "active" } : t));
      toast.success(`Barbearia "${tenantName}" aprovada com sucesso!`);
    } catch (err: any) {
      toast.error("Erro ao aprovar: " + (err.message || "Erro desconhecido"));
    } finally {
      setApprovingId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl sm:text-2xl font-bold">Tenants</h1>
        <p className="text-xs sm:text-sm text-muted-foreground">Todas as barbearias cadastradas</p>
      </div>

      <Card>
        <div className="p-4 pb-3 border-b border-border">
          <div className="flex flex-col sm:flex-row gap-2">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input placeholder="Buscar por nome ou slug..." value={search} onChange={(e) => setSearch(e.target.value)} className="pl-9" />
            </div>
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger className="w-full sm:w-40">
                <SelectValue placeholder="Status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todos</SelectItem>
                <SelectItem value="pending_approval">Aguardando Aprovação</SelectItem>
                <SelectItem value="trial">Trial</SelectItem>
                <SelectItem value="active">Ativo</SelectItem>
                <SelectItem value="past_due">Em Atraso</SelectItem>
                <SelectItem value="blocked">Bloqueado</SelectItem>
                <SelectItem value="canceled">Cancelado</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>
        <CardContent className="p-0">
          {loading ? (
            <div className="p-4 space-y-3">
              {Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-12 w-full" />)}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Nome</TableHead>
                    <TableHead>Slug</TableHead>
                    <TableHead>Plano</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Trial até</TableHead>
                    <TableHead>Vencimento</TableHead>
                    <TableHead className="text-right">Ações</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filtered.map((t) => (
                    <TableRow key={t.id}>
                      <TableCell className="font-medium">{t.name}</TableCell>
                      <TableCell className="text-muted-foreground">/{t.slug}</TableCell>
                      <TableCell className="capitalize">{(t as any).plans?.name || t.plan}</TableCell>
                      <TableCell><TenantStatusBadge status={t.status} /></TableCell>
                      <TableCell className="text-sm">{t.trial_ends_at ? format(new Date(t.trial_ends_at), "dd/MM/yyyy") : "—"}</TableCell>
                      <TableCell className="text-sm">{t.billing_due_date ? format(new Date(t.billing_due_date), "dd/MM/yyyy") : "—"}</TableCell>
                      <TableCell className="text-right space-x-2">
                        {t.status === "pending_approval" && (
                          <Button
                            size="sm"
                            variant="default"
                            disabled={approvingId === t.id}
                            onClick={() => handleApprove(t.id, t.name)}
                          >
                            <CheckCircle className="h-4 w-4 mr-1" />
                            {approvingId === t.id ? "Aprovando..." : "Aprovar"}
                          </Button>
                        )}
                        <Button size="sm" variant="outline" onClick={() => navigate(`/owner/tenant/${t.id}`)}>
                          <Eye className="h-4 w-4 mr-1" /> Detalhes
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                  {filtered.length === 0 && (
                    <TableRow><TableCell colSpan={7} className="text-center text-muted-foreground py-8">Nenhuma barbearia encontrada.</TableCell></TableRow>
                  )}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
};

export default OwnerTenantsPage;
