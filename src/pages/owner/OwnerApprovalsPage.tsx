import { useEffect, useState, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Skeleton } from "@/components/ui/skeleton";
import { CheckCircle, Store, UserCheck, Mail, RefreshCw, Unlock, ShieldOff } from "lucide-react";
import { TenantStatusBadge } from "@/components/owner/TenantStatusBadge";
import { toast } from "sonner";
import { format } from "date-fns";

type PendingBarbershop = {
  id: string;
  name: string;
  slug: string;
  status: string;
  created_at: string;
  plan: string;
};

type PendingUser = {
  user_id: string;
  full_name: string;
  phone: string | null;
  status: string;
  created_at: string;
};

type BlockedBarbershop = {
  id: string;
  name: string;
  slug: string;
  status: string;
  created_at: string;
  plan: string;
};

type BlockedUser = {
  user_id: string;
  full_name: string;
  phone: string | null;
  status: string;
  created_at: string;
};

const OwnerApprovalsPage = () => {
  const [barbershops, setBarbershops] = useState<PendingBarbershop[]>([]);
  const [users, setUsers] = useState<PendingUser[]>([]);
  const [blockedShops, setBlockedShops] = useState<BlockedBarbershop[]>([]);
  const [blockedUsers, setBlockedUsers] = useState<BlockedUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState<string | null>(null);

  const fetchData = useCallback(async () => {
    setLoading(true);
    const [shopRes, userRes, blockedShopRes, blockedUserRes] = await Promise.all([
      supabase
        .from("barbershops")
        .select("id, name, slug, status, created_at, plan")
        .eq("status", "pending_approval")
        .order("created_at", { ascending: false }),
      supabase
        .from("profiles")
        .select("user_id, full_name, phone, status, created_at")
        .in("status", ["pending", "pending_approval"])
        .order("created_at", { ascending: false }),
      supabase
        .from("barbershops")
        .select("id, name, slug, status, created_at, plan")
        .in("status", ["blocked", "canceled"])
        .order("created_at", { ascending: false }),
      supabase
        .from("profiles")
        .select("user_id, full_name, phone, status, created_at")
        .eq("status", "disabled")
        .order("created_at", { ascending: false }),
    ]);
    setBarbershops((shopRes.data as PendingBarbershop[]) || []);
    setUsers((userRes.data as PendingUser[]) || []);
    setBlockedShops((blockedShopRes.data as BlockedBarbershop[]) || []);
    setBlockedUsers((blockedUserRes.data as BlockedUser[]) || []);
    setLoading(false);
  }, []);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const approveBarbershop = async (id: string, name: string) => {
    setActionLoading(`shop-${id}`);
    try {
      const { error } = await supabase.from("barbershops").update({ status: "active" }).eq("id", id);
      if (error) throw error;
      setBarbershops((prev) => prev.filter((b) => b.id !== id));
      toast.success(`Barbearia "${name}" aprovada!`);
    } catch (err: any) {
      toast.error("Erro: " + (err.message || "Erro"));
    } finally {
      setActionLoading(null);
    }
  };

  const approveUser = async (userId: string, fullName: string) => {
    setActionLoading(`user-${userId}`);
    try {
      const { error } = await supabase.functions.invoke("owner-actions", {
        body: { action: "approve-user", user_id: userId },
      });
      if (error) throw error;
      setUsers((prev) => prev.filter((u) => u.user_id !== userId));
      toast.success(`Usuário "${fullName}" aprovado!`);
    } catch (err: any) {
      toast.error("Erro: " + (err.message || "Erro"));
    } finally {
      setActionLoading(null);
    }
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
    } finally {
      setActionLoading(null);
    }
  };

  const unblockBarbershop = async (id: string, name: string) => {
    setActionLoading(`unblock-shop-${id}`);
    try {
      const { error } = await supabase.from("barbershops").update({ status: "active", is_active: true }).eq("id", id);
      if (error) throw error;
      setBlockedShops((prev) => prev.filter((b) => b.id !== id));
      toast.success(`Barbearia "${name}" desbloqueada!`);
    } catch (err: any) {
      toast.error("Erro: " + (err.message || "Erro"));
    } finally {
      setActionLoading(null);
    }
  };

  const unblockUser = async (userId: string, fullName: string) => {
    setActionLoading(`unblock-user-${userId}`);
    try {
      const { error } = await supabase.functions.invoke("owner-actions", {
        body: { action: "enable-user", user_id: userId },
      });
      if (error) throw error;
      setBlockedUsers((prev) => prev.filter((u) => u.user_id !== userId));
      toast.success(`Usuário "${fullName}" desbloqueado!`);
    } catch (err: any) {
      toast.error("Erro: " + (err.message || "Erro"));
    } finally {
      setActionLoading(null);
    }
  };

  const totalPending = barbershops.length + users.length;
  const totalBlocked = blockedShops.length + blockedUsers.length;

  const renderEmpty = (icon: React.ReactNode, title: string, subtitle: string) => (
    <div className="text-center py-12 text-muted-foreground">
      {icon}
      <p className="font-medium">{title}</p>
      <p className="text-sm">{subtitle}</p>
    </div>
  );

  const renderLoading = () => (
    <div className="p-4 space-y-3">
      {Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-12 w-full" />)}
    </div>
  );

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold">Aprovações & Desbloqueios</h1>
          <p className="text-xs sm:text-sm text-muted-foreground">
            Gerencie aprovações pendentes e desbloqueie usuários e barbearias
          </p>
        </div>
        <div className="flex items-center gap-3">
          {totalPending > 0 && (
            <Badge variant="destructive" className="text-sm px-3 py-1">
              {totalPending} pendente{totalPending > 1 ? "s" : ""}
            </Badge>
          )}
          {totalBlocked > 0 && (
            <Badge variant="outline" className="text-sm px-3 py-1 border-destructive/50 text-destructive">
              {totalBlocked} bloqueado{totalBlocked > 1 ? "s" : ""}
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
            Aprovar Barbearias
            {barbershops.length > 0 && <Badge variant="secondary" className="ml-1 text-xs">{barbershops.length}</Badge>}
          </TabsTrigger>
          <TabsTrigger value="users" className="gap-2">
            <UserCheck className="h-4 w-4" />
            Aprovar Usuários
            {users.length > 0 && <Badge variant="secondary" className="ml-1 text-xs">{users.length}</Badge>}
          </TabsTrigger>
          <TabsTrigger value="unblock-shops" className="gap-2">
            <Unlock className="h-4 w-4" />
            Desbloquear Barbearias
            {blockedShops.length > 0 && <Badge variant="secondary" className="ml-1 text-xs">{blockedShops.length}</Badge>}
          </TabsTrigger>
          <TabsTrigger value="unblock-users" className="gap-2">
            <ShieldOff className="h-4 w-4" />
            Desbloquear Usuários
            {blockedUsers.length > 0 && <Badge variant="secondary" className="ml-1 text-xs">{blockedUsers.length}</Badge>}
          </TabsTrigger>
        </TabsList>

        {/* ===== APROVAR BARBEARIAS ===== */}
        <TabsContent value="barbershops">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base">Barbearias Aguardando Aprovação</CardTitle>
            </CardHeader>
            <CardContent className="p-0">
              {loading ? renderLoading() : barbershops.length === 0
                ? renderEmpty(<CheckCircle className="h-10 w-10 mx-auto mb-3 text-primary" />, "Nenhuma barbearia pendente", "Todas já foram aprovadas.")
                : (
                  <div className="overflow-x-auto">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Nome</TableHead>
                          <TableHead>Slug</TableHead>
                          <TableHead>Plano</TableHead>
                          <TableHead>Criada em</TableHead>
                          <TableHead className="text-right">Ações</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {barbershops.map((b) => (
                          <TableRow key={b.id}>
                            <TableCell className="font-medium">{b.name}</TableCell>
                            <TableCell className="text-muted-foreground">/{b.slug}</TableCell>
                            <TableCell className="capitalize">{b.plan}</TableCell>
                            <TableCell className="text-sm">{format(new Date(b.created_at), "dd/MM/yyyy HH:mm")}</TableCell>
                            <TableCell className="text-right">
                              <Button size="sm" disabled={actionLoading === `shop-${b.id}`} onClick={() => approveBarbershop(b.id, b.name)} className="gap-1">
                                <CheckCircle className="h-4 w-4" />
                                {actionLoading === `shop-${b.id}` ? "Aprovando..." : "Aprovar"}
                              </Button>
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

        {/* ===== APROVAR USUÁRIOS ===== */}
        <TabsContent value="users">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base">Usuários Aguardando Aprovação / Confirmação</CardTitle>
            </CardHeader>
            <CardContent className="p-0">
              {loading ? renderLoading() : users.length === 0
                ? renderEmpty(<CheckCircle className="h-10 w-10 mx-auto mb-3 text-primary" />, "Nenhum usuário pendente", "Todos já foram aprovados.")
                : (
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
                        {users.map((u) => (
                          <TableRow key={u.user_id}>
                            <TableCell className="font-medium">{u.full_name || "Sem nome"}</TableCell>
                            <TableCell className="text-muted-foreground">{u.phone || "—"}</TableCell>
                            <TableCell>
                              <Badge variant={u.status === "pending_approval" ? "destructive" : "secondary"} className="text-xs">
                                {u.status === "pending_approval" ? "Aguard. Aprovação" : "Pendente"}
                              </Badge>
                            </TableCell>
                            <TableCell className="text-sm">{format(new Date(u.created_at), "dd/MM/yyyy HH:mm")}</TableCell>
                            <TableCell className="text-right space-x-2">
                              <Button size="sm" variant="outline" disabled={actionLoading === `email-${u.user_id}`} onClick={() => confirmEmail(u.user_id, u.full_name)} className="gap-1">
                                <Mail className="h-4 w-4" />
                                {actionLoading === `email-${u.user_id}` ? "..." : "Confirmar Email"}
                              </Button>
                              <Button size="sm" disabled={actionLoading === `user-${u.user_id}`} onClick={() => approveUser(u.user_id, u.full_name)} className="gap-1">
                                <UserCheck className="h-4 w-4" />
                                {actionLoading === `user-${u.user_id}` ? "..." : "Aprovar"}
                              </Button>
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

        {/* ===== DESBLOQUEAR BARBEARIAS ===== */}
        <TabsContent value="unblock-shops">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base">Barbearias Bloqueadas / Canceladas</CardTitle>
            </CardHeader>
            <CardContent className="p-0">
              {loading ? renderLoading() : blockedShops.length === 0
                ? renderEmpty(<Unlock className="h-10 w-10 mx-auto mb-3 text-primary" />, "Nenhuma barbearia bloqueada", "Todas as barbearias estão ativas.")
                : (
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
                        {blockedShops.map((b) => (
                          <TableRow key={b.id}>
                            <TableCell className="font-medium">{b.name}</TableCell>
                            <TableCell className="text-muted-foreground">/{b.slug}</TableCell>
                            <TableCell className="capitalize">{b.plan}</TableCell>
                            <TableCell><TenantStatusBadge status={b.status} /></TableCell>
                            <TableCell className="text-sm">{format(new Date(b.created_at), "dd/MM/yyyy HH:mm")}</TableCell>
                            <TableCell className="text-right">
                              <Button size="sm" variant="outline" disabled={actionLoading === `unblock-shop-${b.id}`} onClick={() => unblockBarbershop(b.id, b.name)} className="gap-1 border-primary/50 text-primary hover:bg-primary/10">
                                <Unlock className="h-4 w-4" />
                                {actionLoading === `unblock-shop-${b.id}` ? "Desbloqueando..." : "Desbloquear"}
                              </Button>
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

        {/* ===== DESBLOQUEAR USUÁRIOS ===== */}
        <TabsContent value="unblock-users">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base">Usuários Bloqueados / Desativados</CardTitle>
            </CardHeader>
            <CardContent className="p-0">
              {loading ? renderLoading() : blockedUsers.length === 0
                ? renderEmpty(<ShieldOff className="h-10 w-10 mx-auto mb-3 text-primary" />, "Nenhum usuário bloqueado", "Todos os usuários estão ativos.")
                : (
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
                        {blockedUsers.map((u) => (
                          <TableRow key={u.user_id}>
                            <TableCell className="font-medium">{u.full_name || "Sem nome"}</TableCell>
                            <TableCell className="text-muted-foreground">{u.phone || "—"}</TableCell>
                            <TableCell>
                              <Badge variant="destructive" className="text-xs">Desativado</Badge>
                            </TableCell>
                            <TableCell className="text-sm">{format(new Date(u.created_at), "dd/MM/yyyy HH:mm")}</TableCell>
                            <TableCell className="text-right">
                              <Button size="sm" variant="outline" disabled={actionLoading === `unblock-user-${u.user_id}`} onClick={() => unblockUser(u.user_id, u.full_name)} className="gap-1 border-primary/50 text-primary hover:bg-primary/10">
                                <Unlock className="h-4 w-4" />
                                {actionLoading === `unblock-user-${u.user_id}` ? "..." : "Desbloquear"}
                              </Button>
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
