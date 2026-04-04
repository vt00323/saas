import { useEffect, useState, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Skeleton } from "@/components/ui/skeleton";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { CheckCircle, Store, UserCheck, Mail, RefreshCw, Unlock, Lock, Search } from "lucide-react";
import { TenantStatusBadge } from "@/components/owner/TenantStatusBadge";
import { toast } from "sonner";
import { format } from "date-fns";

type Barbershop = {
  id: string;
  name: string;
  slug: string;
  status: string;
  created_at: string;
  plan: string;
  is_active: boolean;
};

type UserProfile = {
  user_id: string;
  full_name: string;
  phone: string | null;
  status: string;
  created_at: string;
};

const OwnerApprovalsPage = () => {
  const [barbershops, setBarbershops] = useState<Barbershop[]>([]);
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [shopSearch, setShopSearch] = useState("");
  const [shopFilter, setShopFilter] = useState("all");
  const [userSearch, setUserSearch] = useState("");
  const [userFilter, setUserFilter] = useState("all");

  const fetchData = useCallback(async () => {
    setLoading(true);
    const [shopRes, userRes] = await Promise.all([
      supabase
        .from("barbershops")
        .select("id, name, slug, status, created_at, plan, is_active")
        .order("created_at", { ascending: false }),
      supabase
        .from("profiles")
        .select("user_id, full_name, phone, status, created_at")
        .order("created_at", { ascending: false }),
    ]);
    setBarbershops((shopRes.data as Barbershop[]) || []);
    setUsers((userRes.data as UserProfile[]) || []);
    setLoading(false);
  }, []);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  // Actions
  const approveBarbershop = async (id: string, name: string) => {
    setActionLoading(`shop-${id}`);
    try {
      const { error } = await supabase.from("barbershops").update({ status: "active", is_active: true }).eq("id", id);
      if (error) throw error;
      setBarbershops((prev) => prev.map((b) => b.id === id ? { ...b, status: "active", is_active: true } : b));
      toast.success(`Barbearia "${name}" ativada!`);
    } catch (err: any) {
      toast.error("Erro: " + (err.message || "Erro"));
    } finally { setActionLoading(null); }
  };

  const blockBarbershop = async (id: string, name: string) => {
    setActionLoading(`block-shop-${id}`);
    try {
      const { error } = await supabase.from("barbershops").update({ status: "blocked" }).eq("id", id);
      if (error) throw error;
      setBarbershops((prev) => prev.map((b) => b.id === id ? { ...b, status: "blocked" } : b));
      toast.success(`Barbearia "${name}" bloqueada.`);
    } catch (err: any) {
      toast.error("Erro: " + (err.message || "Erro"));
    } finally { setActionLoading(null); }
  };

  const approveUser = async (userId: string, fullName: string) => {
    setActionLoading(`user-${userId}`);
    try {
      const { error } = await supabase.functions.invoke("owner-actions", {
        body: { action: "approve-user", user_id: userId },
      });
      if (error) throw error;
      setUsers((prev) => prev.map((u) => u.user_id === userId ? { ...u, status: "active" } : u));
      toast.success(`Usuário "${fullName}" aprovado!`);
    } catch (err: any) {
      toast.error("Erro: " + (err.message || "Erro"));
    } finally { setActionLoading(null); }
  };

  const confirmEmail = async (userId: string, fullName: string) => {
    setActionLoading(`email-${userId}`);
    try {
      const { error } = await supabase.functions.invoke("owner-actions", {
        body: { action: "confirm-user-email", user_id: userId },
      });
      if (error) throw error;
      toast.success(`E-mail de "${fullName}" confirmado!`);
    } catch (err: any) {
      toast.error("Erro: " + (err.message || "Erro"));
    } finally { setActionLoading(null); }
  };

  const disableUser = async (userId: string, fullName: string) => {
    setActionLoading(`disable-${userId}`);
    try {
      const { error } = await supabase.functions.invoke("owner-actions", {
        body: { action: "disable-user", user_id: userId },
      });
      if (error) throw error;
      setUsers((prev) => prev.map((u) => u.user_id === userId ? { ...u, status: "disabled" } : u));
      toast.success(`Usuário "${fullName}" bloqueado.`);
    } catch (err: any) {
      toast.error("Erro: " + (err.message || "Erro"));
    } finally { setActionLoading(null); }
  };

  const enableUser = async (userId: string, fullName: string) => {
    setActionLoading(`enable-${userId}`);
    try {
      const { error } = await supabase.functions.invoke("owner-actions", {
        body: { action: "enable-user", user_id: userId },
      });
      if (error) throw error;
      setUsers((prev) => prev.map((u) => u.user_id === userId ? { ...u, status: "active" } : u));
      toast.success(`Usuário "${fullName}" desbloqueado!`);
    } catch (err: any) {
      toast.error("Erro: " + (err.message || "Erro"));
    } finally { setActionLoading(null); }
  };

  // Filters
  const filteredShops = barbershops.filter((b) => {
    const matchSearch = b.name.toLowerCase().includes(shopSearch.toLowerCase()) || b.slug.toLowerCase().includes(shopSearch.toLowerCase());
    const matchStatus = shopFilter === "all" || b.status === shopFilter;
    return matchSearch && matchStatus;
  });

  const filteredUsers = users.filter((u) => {
    const matchSearch = (u.full_name || "").toLowerCase().includes(userSearch.toLowerCase()) || (u.phone || "").includes(userSearch);
    const matchStatus = userFilter === "all" || u.status === userFilter;
    return matchSearch && matchStatus;
  });

  const pendingCount = barbershops.filter((b) => b.status === "pending_approval").length + users.filter((u) => ["pending", "pending_approval"].includes(u.status)).length;

  const getUserStatusBadge = (status: string) => {
    switch (status) {
      case "active": return <Badge className="text-xs bg-primary/15 text-primary border-primary/30">Ativo</Badge>;
      case "pending": return <Badge variant="secondary" className="text-xs">Pendente</Badge>;
      case "pending_approval": return <Badge variant="destructive" className="text-xs">Aguard. Aprovação</Badge>;
      case "disabled": return <Badge variant="destructive" className="text-xs">Bloqueado</Badge>;
      default: return <Badge variant="outline" className="text-xs">{status}</Badge>;
    }
  };

  const renderLoading = () => (
    <div className="p-4 space-y-3">
      {Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-12 w-full" />)}
    </div>
  );

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold">Aprovações & Desbloqueios</h1>
          <p className="text-xs sm:text-sm text-muted-foreground">
            Gerencie todas as barbearias e usuários — aprove, bloqueie ou desbloqueie
          </p>
        </div>
        <div className="flex items-center gap-3">
          {pendingCount > 0 && (
            <Badge variant="destructive" className="text-sm px-3 py-1">
              {pendingCount} pendente{pendingCount > 1 ? "s" : ""}
            </Badge>
          )}
          <Button variant="outline" size="sm" onClick={fetchData} disabled={loading}>
            <RefreshCw className={`h-4 w-4 mr-1 ${loading ? "animate-spin" : ""}`} />
            Atualizar
          </Button>
        </div>
      </div>

      <Tabs defaultValue="barbershops">
        <TabsList className="flex-wrap h-auto gap-1">
          <TabsTrigger value="barbershops" className="gap-2">
            <Store className="h-4 w-4" />
            Barbearias
            <Badge variant="secondary" className="ml-1 text-xs">{barbershops.length}</Badge>
          </TabsTrigger>
          <TabsTrigger value="users" className="gap-2">
            <UserCheck className="h-4 w-4" />
            Usuários
            <Badge variant="secondary" className="ml-1 text-xs">{users.length}</Badge>
          </TabsTrigger>
        </TabsList>

        {/* ===== BARBEARIAS ===== */}
        <TabsContent value="barbershops">
          <Card>
            <div className="p-4 pb-3 border-b border-border">
              <div className="flex flex-col sm:flex-row gap-2">
                <div className="relative flex-1">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                  <Input placeholder="Buscar por nome ou slug..." value={shopSearch} onChange={(e) => setShopSearch(e.target.value)} className="pl-9" />
                </div>
                <Select value={shopFilter} onValueChange={setShopFilter}>
                  <SelectTrigger className="w-full sm:w-48">
                    <SelectValue placeholder="Status" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Todos os status</SelectItem>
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
              {loading ? renderLoading() : filteredShops.length === 0 ? (
                <div className="text-center py-12 text-muted-foreground">
                  <Store className="h-10 w-10 mx-auto mb-3 opacity-40" />
                  <p className="font-medium">Nenhuma barbearia encontrada</p>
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
                        <TableHead>Criada em</TableHead>
                        <TableHead className="text-right">Ações</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {filteredShops.map((b) => (
                        <TableRow key={b.id}>
                          <TableCell className="font-medium">{b.name}</TableCell>
                          <TableCell className="text-muted-foreground">/{b.slug}</TableCell>
                          <TableCell className="capitalize">{b.plan}</TableCell>
                          <TableCell><TenantStatusBadge status={b.status} /></TableCell>
                          <TableCell className="text-sm">{format(new Date(b.created_at), "dd/MM/yyyy HH:mm")}</TableCell>
                          <TableCell className="text-right space-x-2">
                            {["pending_approval", "blocked", "canceled"].includes(b.status) && (
                              <Button size="sm" disabled={actionLoading === `shop-${b.id}`} onClick={() => approveBarbershop(b.id, b.name)} className="gap-1">
                                <Unlock className="h-4 w-4" />
                                {actionLoading === `shop-${b.id}` ? "..." : b.status === "pending_approval" ? "Aprovar" : "Desbloquear"}
                              </Button>
                            )}
                            {["active", "trial", "past_due"].includes(b.status) && (
                              <Button size="sm" variant="outline" disabled={actionLoading === `block-shop-${b.id}`} onClick={() => blockBarbershop(b.id, b.name)} className="gap-1 text-destructive border-destructive/30 hover:bg-destructive/10">
                                <Lock className="h-4 w-4" />
                                {actionLoading === `block-shop-${b.id}` ? "..." : "Bloquear"}
                              </Button>
                            )}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* ===== USUÁRIOS ===== */}
        <TabsContent value="users">
          <Card>
            <div className="p-4 pb-3 border-b border-border">
              <div className="flex flex-col sm:flex-row gap-2">
                <div className="relative flex-1">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                  <Input placeholder="Buscar por nome ou telefone..." value={userSearch} onChange={(e) => setUserSearch(e.target.value)} className="pl-9" />
                </div>
                <Select value={userFilter} onValueChange={setUserFilter}>
                  <SelectTrigger className="w-full sm:w-48">
                    <SelectValue placeholder="Status" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Todos os status</SelectItem>
                    <SelectItem value="active">Ativo</SelectItem>
                    <SelectItem value="pending">Pendente</SelectItem>
                    <SelectItem value="pending_approval">Aguard. Aprovação</SelectItem>
                    <SelectItem value="disabled">Bloqueado</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <CardContent className="p-0">
              {loading ? renderLoading() : filteredUsers.length === 0 ? (
                <div className="text-center py-12 text-muted-foreground">
                  <UserCheck className="h-10 w-10 mx-auto mb-3 opacity-40" />
                  <p className="font-medium">Nenhum usuário encontrado</p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Nome</TableHead>
                        <TableHead>Telefone</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead>Criado em</TableHead>
                        <TableHead className="text-right">Ações</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {filteredUsers.map((u) => (
                        <TableRow key={u.user_id}>
                          <TableCell className="font-medium">{u.full_name || "Sem nome"}</TableCell>
                          <TableCell className="text-muted-foreground">{u.phone || "—"}</TableCell>
                          <TableCell>{getUserStatusBadge(u.status)}</TableCell>
                          <TableCell className="text-sm">{format(new Date(u.created_at), "dd/MM/yyyy HH:mm")}</TableCell>
                          <TableCell className="text-right space-x-2">
                            {["pending", "pending_approval"].includes(u.status) && (
                              <>
                                <Button size="sm" variant="outline" disabled={actionLoading === `email-${u.user_id}`} onClick={() => confirmEmail(u.user_id, u.full_name)} className="gap-1">
                                  <Mail className="h-4 w-4" />
                                  {actionLoading === `email-${u.user_id}` ? "..." : "Confirmar Email"}
                                </Button>
                                <Button size="sm" disabled={actionLoading === `user-${u.user_id}`} onClick={() => approveUser(u.user_id, u.full_name)} className="gap-1">
                                  <CheckCircle className="h-4 w-4" />
                                  {actionLoading === `user-${u.user_id}` ? "..." : "Aprovar"}
                                </Button>
                              </>
                            )}
                            {u.status === "disabled" && (
                              <Button size="sm" disabled={actionLoading === `enable-${u.user_id}`} onClick={() => enableUser(u.user_id, u.full_name)} className="gap-1">
                                <Unlock className="h-4 w-4" />
                                {actionLoading === `enable-${u.user_id}` ? "..." : "Desbloquear"}
                              </Button>
                            )}
                            {u.status === "active" && (
                              <Button size="sm" variant="outline" disabled={actionLoading === `disable-${u.user_id}`} onClick={() => disableUser(u.user_id, u.full_name)} className="gap-1 text-destructive border-destructive/30 hover:bg-destructive/10">
                                <Lock className="h-4 w-4" />
                                {actionLoading === `disable-${u.user_id}` ? "..." : "Bloquear"}
                              </Button>
                            )}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
};

export default OwnerApprovalsPage;
