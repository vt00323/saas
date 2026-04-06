import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger, DropdownMenuSeparator } from "@/components/ui/dropdown-menu";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Search, MoreVertical, UserX, UserCheck, KeyRound, ShieldCheck, Users, CheckCircle, ShieldOff, Store, Copy, Eye, EyeOff, Loader2 } from "lucide-react";
import { toast } from "sonner";

type UserRow = {
  user_id: string;
  full_name: string;
  phone: string | null;
  status: string;
  last_login_at: string | null;
  created_at: string;
  barbershop_name: string | null;
  barbershop_id: string | null;
  role: string | null;
};

const OwnerUsersPage = () => {
  const [users, setUsers] = useState<UserRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [blockDialog, setBlockDialog] = useState<{ open: boolean; user: UserRow | null; action: "block" | "unblock" }>({ open: false, user: null, action: "block" });

  // Password reset dialog state
  const [passwordDialog, setPasswordDialog] = useState<{ open: boolean; user: UserRow | null }>({ open: false, user: null });
  const [passwordMode, setPasswordMode] = useState<"generate" | "custom">("generate");
  const [customPassword, setCustomPassword] = useState("");
  const [generatedPassword, setGeneratedPassword] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);
  const [resettingPassword, setResettingPassword] = useState(false);

  const fetchUsers = async () => {
    try {
      const { data: profiles } = await supabase
        .from("profiles")
        .select("user_id, full_name, phone, status, last_login_at, created_at")
        .order("created_at", { ascending: false });

      if (!profiles) { setUsers([]); return; }

      const { data: links } = await supabase
        .from("user_barbershops")
        .select("user_id, barbershop_id, role, barbershops:barbershop_id(name)");

      const linkMap = new Map<string, { barbershop_name: string; barbershop_id: string; role: string }>();
      if (links) {
        for (const l of links) {
          const bName = (l as any).barbershops?.name || null;
          if (!linkMap.has(l.user_id) || l.role === "admin") {
            linkMap.set(l.user_id, { barbershop_name: bName, barbershop_id: l.barbershop_id, role: l.role });
          }
        }
      }

      const rows: UserRow[] = profiles.map(p => {
        const link = linkMap.get(p.user_id);
        return {
          ...p,
          status: (p as any).status || "active",
          last_login_at: (p as any).last_login_at || null,
          barbershop_name: link?.barbershop_name || null,
          barbershop_id: link?.barbershop_id || null,
          role: link?.role || null,
        };
      });

      setUsers(rows);
    } catch {
      toast.error("Erro ao carregar usuários");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchUsers(); }, []);

  const callOwnerAction = async (action: string, params: Record<string, any>) => {
    const { data, error } = await supabase.functions.invoke("owner-actions", {
      body: { action, ...params },
    });
    if (error) throw new Error(error.message);
    if (data?.error) throw new Error(data.error);
    return data;
  };

  const handleBlockConfirm = async () => {
    const u = blockDialog.user;
    if (!u) return;
    setActionLoading(u.user_id);
    try {
      if (blockDialog.action === "block") {
        await callOwnerAction("disable-user", { user_id: u.user_id });
        toast.success(`Usuário ${u.full_name || u.user_id} bloqueado com sucesso`);
      } else {
        await callOwnerAction("enable-user", { user_id: u.user_id });
        toast.success(`Usuário ${u.full_name || u.user_id} desbloqueado com sucesso`);
      }
      setBlockDialog({ open: false, user: null, action: "block" });
      fetchUsers();
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setActionLoading(null);
    }
  };

  const openPasswordDialog = (u: UserRow) => {
    setPasswordDialog({ open: true, user: u });
    setPasswordMode("generate");
    setCustomPassword("");
    setGeneratedPassword(null);
    setShowPassword(false);
  };

  const handleResetPassword = async () => {
    const u = passwordDialog.user;
    if (!u) return;
    setResettingPassword(true);
    try {
      const params: Record<string, any> = { user_id: u.user_id };
      if (passwordMode === "custom") {
        if (customPassword.length < 6) {
          toast.error("A senha deve ter no mínimo 6 caracteres");
          setResettingPassword(false);
          return;
        }
        params.custom_password = customPassword;
      }
      const result = await callOwnerAction("reset-user-password", params);
      setGeneratedPassword(result.generated_password);
      setShowPassword(true);
      toast.success("Senha redefinida com sucesso!");
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setResettingPassword(false);
    }
  };

  const copyPassword = () => {
    if (generatedPassword) {
      navigator.clipboard.writeText(generatedPassword);
      toast.success("Senha copiada!");
    }
  };

  const handleChangeRole = async (u: UserRow, newRole: string) => {
    if (!u.barbershop_id) { toast.error("Usuário sem barbearia vinculada"); return; }
    setActionLoading(u.user_id);
    try {
      await callOwnerAction("change-user-role", { user_id: u.user_id, barbershop_id: u.barbershop_id, new_role: newRole });
      toast.success(`Role alterada para ${newRole}`);
      fetchUsers();
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setActionLoading(null);
    }
  };

  const handleApprove = async (u: UserRow) => {
    setActionLoading(u.user_id);
    try {
      await callOwnerAction("approve-user", { user_id: u.user_id });
      toast.success(`Usuário ${u.full_name || u.user_id} aprovado com sucesso`);
      fetchUsers();
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setActionLoading(null);
    }
  };

  const handleConfirmEmail = async (u: UserRow) => {
    setActionLoading(u.user_id);
    try {
      await callOwnerAction("confirm-user-email", { user_id: u.user_id });
      toast.success(`Email de ${u.full_name || u.user_id} confirmado com sucesso`);
      fetchUsers();
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setActionLoading(null);
    }
  };

  const filtered = users.filter(u => {
    const matchSearch = (u.full_name || "").toLowerCase().includes(search.toLowerCase()) ||
      (u.barbershop_name || "").toLowerCase().includes(search.toLowerCase());
    const matchRole = roleFilter === "all" || u.role === roleFilter;
    const matchStatus = statusFilter === "all" || u.status === statusFilter;
    return matchSearch && matchRole && matchStatus;
  });

  const getRoleBadge = (role: string | null) => {
    if (role === "admin") return <Badge className="bg-primary/20 text-primary border-primary/30 text-xs">Admin</Badge>;
    if (role === "staff") return <Badge className="bg-amber-500/20 text-amber-500 border-amber-500/30 text-xs">Staff</Badge>;
    if (role === "client") return <Badge variant="outline" className="text-xs">Cliente</Badge>;
    return <Badge variant="outline" className="text-xs text-muted-foreground">—</Badge>;
  };

  const getStatusBadge = (status: string) => {
    if (status === "active") return <Badge className="bg-emerald-500/20 text-emerald-500 border-emerald-500/30 text-xs">Ativo</Badge>;
    if (status === "pending") return <Badge className="bg-amber-500/20 text-amber-500 border-amber-500/30 text-xs">Pendente</Badge>;
    if (status === "pending_approval") return <Badge className="bg-orange-500/20 text-orange-500 border-orange-500/30 text-xs">Aguard. Aprovação</Badge>;
    if (status === "disabled") return <Badge variant="destructive" className="text-xs">Bloqueado</Badge>;
    return <Badge variant="outline" className="text-xs">{status}</Badge>;
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold flex items-center gap-2">
          <Users className="h-6 w-6" /> Usuários
        </h1>
        <p className="text-sm text-muted-foreground">Gerencie todos os usuários do sistema — bloqueie ou desbloqueie o acesso individualmente</p>
      </div>

      <Card>
        <div className="p-4 pb-3 border-b border-border">
          <div className="flex flex-col sm:flex-row gap-2">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input placeholder="Buscar por nome ou barbearia..." value={search} onChange={(e) => setSearch(e.target.value)} className="pl-9" />
            </div>
            <Select value={roleFilter} onValueChange={setRoleFilter}>
              <SelectTrigger className="w-full sm:w-36">
                <SelectValue placeholder="Role" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todas</SelectItem>
                <SelectItem value="admin">Admin</SelectItem>
                <SelectItem value="staff">Staff</SelectItem>
                <SelectItem value="client">Cliente</SelectItem>
              </SelectContent>
            </Select>
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger className="w-full sm:w-36">
                <SelectValue placeholder="Status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todos</SelectItem>
                <SelectItem value="pending">Pendentes</SelectItem>
                <SelectItem value="pending_approval">Aguard. Aprovação</SelectItem>
                <SelectItem value="active">Ativos</SelectItem>
                <SelectItem value="disabled">Bloqueados</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        <div className="p-0">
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
                    <TableHead>Barbearia</TableHead>
                    <TableHead>Role</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-center">Bloquear</TableHead>
                    <TableHead className="text-right">Ações</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filtered.map((u) => (
                    <TableRow key={u.user_id} className={u.status === "disabled" ? "opacity-60" : ""}>
                      <TableCell>
                        <div>
                          <span className="font-medium">{u.full_name || "Sem nome"}</span>
                          <span className="block text-xs text-muted-foreground">{u.phone || "—"}</span>
                        </div>
                      </TableCell>
                      <TableCell>
                        {u.barbershop_name ? (
                          <div className="flex items-center gap-1.5">
                            <Store className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                            <span className="text-sm">{u.barbershop_name}</span>
                          </div>
                        ) : (
                          <span className="text-sm text-muted-foreground">—</span>
                        )}
                      </TableCell>
                      <TableCell>{getRoleBadge(u.role)}</TableCell>
                      <TableCell>{getStatusBadge(u.status)}</TableCell>
                      <TableCell className="text-center">
                        {u.status === "active" ? (
                          <Button
                            size="sm"
                            variant="destructive"
                            className="gap-1.5 text-xs h-8"
                            disabled={actionLoading === u.user_id}
                            onClick={() => setBlockDialog({ open: true, user: u, action: "block" })}
                          >
                            <ShieldOff className="h-3.5 w-3.5" />
                            Bloquear
                          </Button>
                        ) : u.status === "disabled" ? (
                          <Button
                            size="sm"
                            variant="outline"
                            className="gap-1.5 text-xs h-8 border-emerald-500/30 text-emerald-600 hover:bg-emerald-500/10"
                            disabled={actionLoading === u.user_id}
                            onClick={() => setBlockDialog({ open: true, user: u, action: "unblock" })}
                          >
                            <UserCheck className="h-3.5 w-3.5" />
                            Desbloquear
                          </Button>
                        ) : (
                          <Button
                            size="sm"
                            variant="outline"
                            className="gap-1.5 text-xs h-8 border-emerald-500/30 text-emerald-600 hover:bg-emerald-500/10"
                            disabled={actionLoading === u.user_id}
                            onClick={() => handleApprove(u)}
                          >
                            <CheckCircle className="h-3.5 w-3.5" />
                            Aprovar
                          </Button>
                        )}
                      </TableCell>
                      <TableCell className="text-right">
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button size="sm" variant="ghost" className="h-8 w-8 p-0" disabled={actionLoading === u.user_id}>
                              <MoreVertical className="h-4 w-4" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuItem onClick={() => handleConfirmEmail(u)}>
                              <CheckCircle className="h-4 w-4 mr-2" /> Confirmar Email
                            </DropdownMenuItem>
                            <DropdownMenuItem onClick={() => openPasswordDialog(u)}>
                              <KeyRound className="h-4 w-4 mr-2" /> Reset Senha
                            </DropdownMenuItem>
                            {u.role && u.role !== "client" && (
                              <>
                                <DropdownMenuSeparator />
                                {u.role !== "admin" && (
                                  <DropdownMenuItem onClick={() => handleChangeRole(u, "admin")}>
                                    <ShieldCheck className="h-4 w-4 mr-2" /> Tornar Admin
                                  </DropdownMenuItem>
                                )}
                                {u.role !== "staff" && (
                                  <DropdownMenuItem onClick={() => handleChangeRole(u, "staff")}>
                                    <ShieldCheck className="h-4 w-4 mr-2" /> Tornar Staff
                                  </DropdownMenuItem>
                                )}
                              </>
                            )}
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </TableCell>
                    </TableRow>
                  ))}
                  {filtered.length === 0 && (
                    <TableRow>
                      <TableCell colSpan={6} className="text-center text-muted-foreground py-8">
                        Nenhum usuário encontrado.
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </div>
          )}
        </div>
      </Card>

      {/* Block/Unblock Confirmation Dialog */}
      <Dialog open={blockDialog.open} onOpenChange={(open) => !open && setBlockDialog({ open: false, user: null, action: "block" })}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {blockDialog.action === "block" ? "Bloquear Usuário" : "Desbloquear Usuário"}
            </DialogTitle>
            <DialogDescription>
              {blockDialog.action === "block" ? (
                <>
                  Tem certeza que deseja <strong>bloquear</strong> o acesso de{" "}
                  <strong>{blockDialog.user?.full_name || "este usuário"}</strong>
                  {blockDialog.user?.barbershop_name && (
                    <> da barbearia <strong>{blockDialog.user.barbershop_name}</strong></>
                  )}
                  ? O usuário será desconectado imediatamente e não poderá mais acessar o sistema.
                </>
              ) : (
                <>
                  Deseja <strong>desbloquear</strong> o acesso de{" "}
                  <strong>{blockDialog.user?.full_name || "este usuário"}</strong>
                  {blockDialog.user?.barbershop_name && (
                    <> da barbearia <strong>{blockDialog.user.barbershop_name}</strong></>
                  )}
                  ? O usuário poderá fazer login novamente.
                </>
              )}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setBlockDialog({ open: false, user: null, action: "block" })}>
              Cancelar
            </Button>
            <Button
              variant={blockDialog.action === "block" ? "destructive" : "default"}
              onClick={handleBlockConfirm}
              disabled={actionLoading !== null}
            >
              {blockDialog.action === "block" ? (
                <><ShieldOff className="h-4 w-4 mr-2" /> Confirmar Bloqueio</>
              ) : (
                <><UserCheck className="h-4 w-4 mr-2" /> Confirmar Desbloqueio</>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Password Reset Dialog */}
      <Dialog open={passwordDialog.open} onOpenChange={(open) => {
        if (!open) {
          setPasswordDialog({ open: false, user: null });
          setGeneratedPassword(null);
          setCustomPassword("");
          setShowPassword(false);
        }
      }}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <KeyRound className="h-5 w-5" /> Redefinir Senha
            </DialogTitle>
            <DialogDescription>
              Redefinir a senha de <strong>{passwordDialog.user?.full_name || "usuário"}</strong> sem que ele precise solicitar.
            </DialogDescription>
          </DialogHeader>

          {generatedPassword ? (
            <div className="space-y-4">
              <div className="rounded-lg border border-border bg-muted/50 p-4 space-y-3">
                <p className="text-sm font-medium text-foreground">Nova senha definida com sucesso:</p>
                <div className="flex items-center gap-2">
                  <Input
                    value={generatedPassword}
                    readOnly
                    type={showPassword ? "text" : "password"}
                    className="font-mono text-sm"
                  />
                  <Button size="icon" variant="outline" onClick={() => setShowPassword(!showPassword)}>
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </Button>
                  <Button size="icon" variant="outline" onClick={copyPassword}>
                    <Copy className="h-4 w-4" />
                  </Button>
                </div>
                <p className="text-xs text-amber-600 dark:text-amber-400">
                  ⚠️ Copie e envie esta senha ao usuário. Ela não será exibida novamente.
                </p>
              </div>
              <DialogFooter>
                <Button onClick={() => { setPasswordDialog({ open: false, user: null }); setGeneratedPassword(null); setCustomPassword(""); setShowPassword(false); }}>
                  Fechar
                </Button>
              </DialogFooter>
            </div>
          ) : (
            <div className="space-y-4">
              <RadioGroup value={passwordMode} onValueChange={(v) => setPasswordMode(v as "generate" | "custom")} className="space-y-3">
                <div className="flex items-start gap-3 rounded-lg border border-border p-3 cursor-pointer hover:bg-muted/50" onClick={() => setPasswordMode("generate")}>
                  <RadioGroupItem value="generate" id="generate" className="mt-0.5" />
                  <div>
                    <Label htmlFor="generate" className="font-medium cursor-pointer">Gerar senha automática</Label>
                    <p className="text-xs text-muted-foreground mt-0.5">Uma senha forte de 12 caracteres será gerada automaticamente</p>
                  </div>
                </div>
                <div className="flex items-start gap-3 rounded-lg border border-border p-3 cursor-pointer hover:bg-muted/50" onClick={() => setPasswordMode("custom")}>
                  <RadioGroupItem value="custom" id="custom" className="mt-0.5" />
                  <div className="flex-1">
                    <Label htmlFor="custom" className="font-medium cursor-pointer">Definir senha personalizada</Label>
                    <p className="text-xs text-muted-foreground mt-0.5">Escolha uma senha específica para o usuário</p>
                    {passwordMode === "custom" && (
                      <div className="mt-2 flex items-center gap-2">
                        <Input
                          type={showPassword ? "text" : "password"}
                          value={customPassword}
                          onChange={(e) => setCustomPassword(e.target.value)}
                          placeholder="Mínimo 6 caracteres"
                          className="text-sm"
                        />
                        <Button size="icon" variant="ghost" onClick={(e) => { e.stopPropagation(); setShowPassword(!showPassword); }}>
                          {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                        </Button>
                      </div>
                    )}
                  </div>
                </div>
              </RadioGroup>

              <DialogFooter className="gap-2">
                <Button variant="outline" onClick={() => { setPasswordDialog({ open: false, user: null }); setCustomPassword(""); }}>
                  Cancelar
                </Button>
                <Button
                  onClick={handleResetPassword}
                  disabled={resettingPassword || (passwordMode === "custom" && customPassword.length < 6)}
                >
                  {resettingPassword && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
                  Redefinir Senha
                </Button>
              </DialogFooter>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default OwnerUsersPage;