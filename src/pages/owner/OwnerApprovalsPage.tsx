import { useEffect, useState, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Skeleton } from "@/components/ui/skeleton";
import { CheckCircle, Store, UserCheck, Mail, RefreshCw } from "lucide-react";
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
  email: string | null;
  email_confirmed: boolean;
};

const OwnerApprovalsPage = () => {
  const [barbershops, setBarbershops] = useState<PendingBarbershop[]>([]);
  const [users, setUsers] = useState<PendingUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState<string | null>(null);

  const fetchData = useCallback(async () => {
    setLoading(true);
    const [shopRes, userRes] = await Promise.all([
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
    ]);
    setBarbershops((shopRes.data as PendingBarbershop[]) || []);
    setUsers(
      (userRes.data || []).map((u: any) => ({
        ...u,
        email: null,
        email_confirmed: false,
      }))
    );
    setLoading(false);
  }, []);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const approveBarbershop = async (id: string, name: string) => {
    setActionLoading(`shop-${id}`);
    try {
      const { error } = await supabase
        .from("barbershops")
        .update({ status: "active" })
        .eq("id", id);
      if (error) throw error;
      setBarbershops((prev) => prev.filter((b) => b.id !== id));
      toast.success(`Barbearia "${name}" aprovada!`);
    } catch (err: any) {
      toast.error("Erro ao aprovar barbearia: " + (err.message || "Erro"));
    } finally {
      setActionLoading(null);
    }
  };

  const approveUser = async (userId: string, fullName: string) => {
    setActionLoading(`user-${userId}`);
    try {
      // Confirm email + activate via owner-actions edge function
      const { error: confirmErr } = await supabase.functions.invoke("owner-actions", {
        body: { action: "confirm-user-email", user_id: userId },
      });
      if (confirmErr) throw confirmErr;

      // Update profile status
      const { error: profileErr } = await supabase.functions.invoke("owner-actions", {
        body: { action: "update-profile-status", user_id: userId, status: "active" },
      });
      if (profileErr) throw profileErr;

      setUsers((prev) => prev.filter((u) => u.user_id !== userId));
      toast.success(`Usuário "${fullName}" aprovado e e-mail confirmado!`);
    } catch (err: any) {
      toast.error("Erro ao aprovar usuário: " + (err.message || "Erro"));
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
      toast.error("Erro ao confirmar e-mail: " + (err.message || "Erro"));
    } finally {
      setActionLoading(null);
    }
  };

  const totalPending = barbershops.length + users.length;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold">Aprovações</h1>
          <p className="text-xs sm:text-sm text-muted-foreground">
            Gerencie todas as aprovações pendentes em um só lugar
          </p>
        </div>
        <div className="flex items-center gap-3">
          {totalPending > 0 && (
            <Badge variant="destructive" className="text-sm px-3 py-1">
              {totalPending} pendente{totalPending > 1 ? "s" : ""}
            </Badge>
          )}
          <Button variant="outline" size="sm" onClick={fetchData} disabled={loading}>
            <RefreshCw className={`h-4 w-4 mr-1 ${loading ? "animate-spin" : ""}`} />
            Atualizar
          </Button>
        </div>
      </div>

      <Tabs defaultValue="barbershops">
        <TabsList>
          <TabsTrigger value="barbershops" className="gap-2">
            <Store className="h-4 w-4" />
            Barbearias
            {barbershops.length > 0 && (
              <Badge variant="secondary" className="ml-1 text-xs">{barbershops.length}</Badge>
            )}
          </TabsTrigger>
          <TabsTrigger value="users" className="gap-2">
            <UserCheck className="h-4 w-4" />
            Usuários
            {users.length > 0 && (
              <Badge variant="secondary" className="ml-1 text-xs">{users.length}</Badge>
            )}
          </TabsTrigger>
        </TabsList>

        <TabsContent value="barbershops">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base">Barbearias Aguardando Aprovação</CardTitle>
            </CardHeader>
            <CardContent className="p-0">
              {loading ? (
                <div className="p-4 space-y-3">
                  {Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-12 w-full" />)}
                </div>
              ) : barbershops.length === 0 ? (
                <div className="text-center py-12 text-muted-foreground">
                  <CheckCircle className="h-10 w-10 mx-auto mb-3 text-green-500" />
                  <p className="font-medium">Nenhuma barbearia pendente</p>
                  <p className="text-sm">Todas as barbearias já foram aprovadas.</p>
                </div>
              ) : (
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
                          <TableCell className="text-sm">
                            {format(new Date(b.created_at), "dd/MM/yyyy HH:mm")}
                          </TableCell>
                          <TableCell className="text-right">
                            <Button
                              size="sm"
                              disabled={actionLoading === `shop-${b.id}`}
                              onClick={() => approveBarbershop(b.id, b.name)}
                              className="gap-1"
                            >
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

        <TabsContent value="users">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base">Usuários Aguardando Aprovação / Confirmação</CardTitle>
            </CardHeader>
            <CardContent className="p-0">
              {loading ? (
                <div className="p-4 space-y-3">
                  {Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-12 w-full" />)}
                </div>
              ) : users.length === 0 ? (
                <div className="text-center py-12 text-muted-foreground">
                  <CheckCircle className="h-10 w-10 mx-auto mb-3 text-green-500" />
                  <p className="font-medium">Nenhum usuário pendente</p>
                  <p className="text-sm">Todos os usuários já foram aprovados.</p>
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
                      {users.map((u) => (
                        <TableRow key={u.user_id}>
                          <TableCell className="font-medium">{u.full_name || "Sem nome"}</TableCell>
                          <TableCell className="text-muted-foreground">{u.phone || "—"}</TableCell>
                          <TableCell>
                            <Badge variant={u.status === "pending_approval" ? "destructive" : "secondary"} className="text-xs">
                              {u.status === "pending_approval" ? "Aguard. Aprovação" : "Pendente"}
                            </Badge>
                          </TableCell>
                          <TableCell className="text-sm">
                            {format(new Date(u.created_at), "dd/MM/yyyy HH:mm")}
                          </TableCell>
                          <TableCell className="text-right space-x-2">
                            <Button
                              size="sm"
                              variant="outline"
                              disabled={actionLoading === `email-${u.user_id}`}
                              onClick={() => confirmEmail(u.user_id, u.full_name)}
                              className="gap-1"
                            >
                              <Mail className="h-4 w-4" />
                              {actionLoading === `email-${u.user_id}` ? "..." : "Confirmar Email"}
                            </Button>
                            <Button
                              size="sm"
                              disabled={actionLoading === `user-${u.user_id}`}
                              onClick={() => approveUser(u.user_id, u.full_name)}
                              className="gap-1"
                            >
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
      </Tabs>
    </div>
  );
};

export default OwnerApprovalsPage;
