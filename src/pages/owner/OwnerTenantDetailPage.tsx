import { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { useTenant } from "@/contexts/TenantContext";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from "@/components/ui/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger, DropdownMenuSeparator } from "@/components/ui/dropdown-menu";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { TenantStatusBadge } from "@/components/owner/TenantStatusBadge";
import {
  ArrowLeft, Save, LogIn, MoreVertical, KeyRound, UserX, UserCheck,
  ShieldCheck, CheckCircle, Trash2, Calendar, Scissors, Users, DollarSign, Link2, AlertTriangle, XCircle, Copy, Eye, EyeOff, Loader2
} from "lucide-react";
import { toast } from "sonner";
import { format } from "date-fns";

type Plan = { id: string; name: string };
type TenantUser = {
  user_id: string;
  full_name: string;
  phone: string | null;
  status: string;
  role: string;
};

const OwnerTenantDetailPage = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { setTenant } = useTenant();
  const [tenant, setTenantData] = useState<any>(null);
  const [plans, setPlans] = useState<Plan[]>([]);
  const [history, setHistory] = useState<any[]>([]);
  const [tenantUsers, setTenantUsers] = useState<TenantUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState<string | null>(null);

  // Editable fields
  const [newStatus, setNewStatus] = useState("");
  const [newPlanId, setNewPlanId] = useState("");
  const [trialDays, setTrialDays] = useState("");
  const [editName, setEditName] = useState("");
  const [editSlug, setEditSlug] = useState("");
  const [slugAvailable, setSlugAvailable] = useState<boolean | null>(null);
  const [isActive, setIsActive] = useState(true);

  // Stats
  const [stats, setStats] = useState({ appointments: 0, revenue: 0, barbers: 0, services: 0 });

  // Delete dialog
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleteConfirmName, setDeleteConfirmName] = useState("");

  // Password reset dialog state
  const [passwordDialog, setPasswordDialog] = useState<{ open: boolean; user: TenantUser | null }>({ open: false, user: null });
  const [passwordMode, setPasswordMode] = useState<"generate" | "custom">("generate");
  const [customPassword, setCustomPassword] = useState("");
  const [generatedPassword, setGeneratedPassword] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);
  const [resettingPassword, setResettingPassword] = useState(false);

  const fetchAll = async () => {
    try {
      const [tRes, pRes, hRes, uRes] = await Promise.all([
        supabase.from("barbershops").select("*").eq("id", id!).maybeSingle(),
        supabase.from("plans").select("id, name").eq("is_active", true),
        supabase.from("tenant_plan_history").select("*").eq("barbershop_id", id!).order("created_at", { ascending: false }),
        supabase.from("user_barbershops").select("user_id, role").eq("barbershop_id", id!),
      ]);
      if (tRes.data) {
        setTenantData(tRes.data);
        setNewStatus(tRes.data.status);
        setNewPlanId(tRes.data.plan_id || "none");
        setEditName(tRes.data.name);
        setEditSlug(tRes.data.slug);
        setIsActive(tRes.data.is_active);
      }
      setPlans(pRes.data || []);
      setHistory(hRes.data || []);

      // Fetch profiles
      if (uRes.data && uRes.data.length > 0) {
        const userIds = uRes.data.map(u => u.user_id);
        const { data: profiles } = await supabase.from("profiles").select("user_id, full_name, phone, status").in("user_id", userIds);
        const profileMap = new Map((profiles || []).map(p => [p.user_id, p]));
        setTenantUsers(uRes.data.map(u => {
          const prof = profileMap.get(u.user_id);
          return {
            user_id: u.user_id, full_name: prof?.full_name || "—",
            phone: prof?.phone || null, status: prof?.status || "active", role: u.role,
          };
        }));
      } else {
        setTenantUsers([]);
      }

      // Stats
      const now = new Date();
      const monthStart = new Date(now.getFullYear(), now.getMonth(), 1).toISOString().split("T")[0];
      const [apptRes, comandaRes, barberRes, serviceRes] = await Promise.all([
        supabase.from("appointments").select("id", { count: "exact", head: true }).eq("barbershop_id", id!).gte("appointment_date", monthStart),
        supabase.from("comandas").select("total").eq("barbershop_id", id!).eq("status", "fechada").gte("created_at", new Date(now.getFullYear(), now.getMonth(), 1).toISOString()),
        supabase.from("barbers").select("id", { count: "exact", head: true }).eq("barbershop_id", id!).eq("is_active", true),
        supabase.from("services").select("id", { count: "exact", head: true }).eq("barbershop_id", id!).eq("is_active", true),
      ]);
      const revenue = (comandaRes.data || []).reduce((s, c) => s + Number(c.total), 0);
      setStats({
        appointments: apptRes.count || 0,
        revenue,
        barbers: barberRes.count || 0,
        services: serviceRes.count || 0,
      });
    } catch (err) {
      toast.error("Erro ao carregar dados do tenant");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchAll(); }, [id]);

  // Slug validation
  useEffect(() => {
    if (!tenant || editSlug === tenant.slug) { setSlugAvailable(null); return; }
    const t = setTimeout(async () => {
      const sanitized = editSlug.toLowerCase().replace(/[^a-z0-9-]/g, "-").replace(/-+/g, "-").replace(/^-|-$/g, "");
      setEditSlug(sanitized);
      if (!sanitized) { setSlugAvailable(false); return; }
      const { data } = await supabase.from("barbershops").select("id").eq("slug", sanitized).neq("id", id!).maybeSingle();
      setSlugAvailable(!data);
    }, 500);
    return () => clearTimeout(t);
  }, [editSlug, tenant]);

  const logHistory = async (oldStatus: string, newStatusVal: string, oldPlan: string, newPlan: string, reason: string) => {
    await supabase.from("tenant_plan_history").insert({
      barbershop_id: id!, old_status: oldStatus, new_status: newStatusVal,
      old_plan: oldPlan, new_plan: newPlan, changed_by: user?.id, reason,
    });
  };

  const handleSave = async () => {
    if (!tenant) return;
    try {
      const updates: any = {};
      let reason = "";

      if (editName !== tenant.name) {
        updates.name = editName;
        reason += `Nome: ${tenant.name} → ${editName}. `;
      }
      if (editSlug !== tenant.slug) {
        if (slugAvailable === false) { toast.error("Slug indisponível"); return; }
        updates.slug = editSlug;
        reason += `Slug: ${tenant.slug} → ${editSlug}. `;
      }
      if (newStatus !== tenant.status) {
        updates.status = newStatus;
        reason += `Status: ${tenant.status} → ${newStatus}. `;
      }
      if (isActive !== tenant.is_active) {
        updates.is_active = isActive;
        reason += `Ativo: ${tenant.is_active} → ${isActive}. `;
      }
      const effectivePlanId = newPlanId === "none" ? null : newPlanId;
      if (effectivePlanId !== (tenant.plan_id || null)) {
        updates.plan_id = effectivePlanId;
        const planName = plans.find((p) => p.id === newPlanId)?.name || "nenhum";
        reason += `Plano: ${planName}. `;
      }

      if (Object.keys(updates).length === 0) { toast.info("Nenhuma alteração"); return; }

      const { error } = await supabase.from("barbershops").update(updates).eq("id", id!);
      if (error) { toast.error("Erro ao salvar"); return; }

      // Also update barbershop_settings name if changed
      if (updates.name) {
        await supabase.from("barbershop_settings").update({ name: updates.name }).eq("barbershop_id", id!);
      }

      await logHistory(tenant.status, updates.status || tenant.status, tenant.plan_id || "", updates.plan_id ?? tenant.plan_id ?? "", reason.trim());
      toast.success("Alterações salvas");
      fetchAll();
    } catch { toast.error("Erro inesperado ao salvar"); }
  };

  const handleExtendTrial = async () => {
    const days = parseInt(trialDays);
    if (!days || days < 1) { toast.error("Informe dias válidos"); return; }
    const newDate = new Date();
    newDate.setDate(newDate.getDate() + days);
    const { error } = await supabase.from("barbershops").update({ trial_ends_at: newDate.toISOString(), status: "trial" }).eq("id", id!);
    if (error) { toast.error("Erro"); return; }
    await logHistory(tenant.status, "trial", "", "", `Trial estendido por ${days} dias`);
    toast.success(`Trial estendido por ${days} dias`);
    setTrialDays("");
    fetchAll();
  };

  const handleImpersonate = async () => {
    setTenant(tenant.id, tenant.slug, tenant.name);
    localStorage.setItem("owner_impersonating", "true");
    await supabase.from("owner_logs").insert({ barbershop_id: tenant.id, event_type: "impersonation_start", description: `Owner acessou dashboard de ${tenant.name}`, severity: "warning", actor_id: user?.id } as any);
    toast.success(`Acessando ${tenant.name}`);
    navigate("/admin");
  };

  const handleDelete = async () => {
    if (deleteConfirmName !== tenant.name) { toast.error("Nome não confere"); return; }
    try {
      const { data, error } = await supabase.functions.invoke("owner-actions", {
        body: { action: "delete-tenant", barbershop_id: id },
      });
      if (error) throw new Error(error.message);
      if (data?.error) throw new Error(data.error);
      toast.success("Barbearia excluída");
      navigate("/owner");
    } catch (e: any) {
      toast.error(e.message);
    }
  };

  const callOwnerAction = async (action: string, params: Record<string, any>) => {
    const { data, error } = await supabase.functions.invoke("owner-actions", { body: { action, ...params } });
    if (error) throw new Error(error.message);
    if (data?.error) throw new Error(data.error);
    return data;
  };

  const handleUserAction = async (userId: string, action: string, extraParams?: Record<string, any>) => {
    setActionLoading(userId);
    try {
      await callOwnerAction(action, { user_id: userId, ...extraParams });
      toast.success("Ação executada com sucesso");
      fetchAll();
    } catch (e: any) { toast.error(e.message); } finally { setActionLoading(null); }
  };

  const openPasswordDialog = (u: TenantUser) => {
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

  if (loading) return <p className="text-muted-foreground p-8">Carregando...</p>;
  if (!tenant) return <p className="text-destructive p-8">Tenant não encontrado.</p>;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <Button variant="ghost" onClick={() => navigate("/owner")} className="gap-2">
          <ArrowLeft className="h-4 w-4" /> Voltar
        </Button>
        <div className="flex gap-2">
          <Button size="sm" onClick={handleImpersonate} className="gap-1">
            <LogIn className="h-4 w-4" /> Acessar Dashboard
          </Button>
          <Button size="sm" variant="destructive" onClick={() => setDeleteOpen(true)} className="gap-1">
            <Trash2 className="h-4 w-4" /> Excluir
          </Button>
        </div>
      </div>

      <div className="flex items-center gap-3">
        <h1 className="text-2xl font-bold">{tenant.name}</h1>
        <TenantStatusBadge status={tenant.status} />
        {tenant.deleted_at && <Badge variant="destructive">Excluída</Badge>}
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {[
          { label: "Agendamentos (mês)", value: stats.appointments, icon: Calendar, color: "text-primary" },
          { label: "Receita (mês)", value: `R$ ${stats.revenue.toFixed(0)}`, icon: DollarSign, color: "text-emerald-500" },
          { label: "Barbeiros ativos", value: stats.barbers, icon: Scissors, color: "text-blue-500" },
          { label: "Serviços ativos", value: stats.services, icon: Users, color: "text-amber-500" },
        ].map((s) => (
          <Card key={s.label}>
            <CardContent className="pt-4 pb-3 px-4 flex items-center gap-3">
              <div className="p-2 rounded-lg bg-muted"><s.icon className={`h-4 w-4 ${s.color}`} /></div>
              <div>
                <p className="text-lg font-bold leading-none">{s.value}</p>
                <p className="text-[11px] text-muted-foreground mt-0.5">{s.label}</p>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="grid md:grid-cols-2 gap-6">
        {/* Editable Info */}
        <Card>
          <CardHeader><CardTitle className="text-base">Dados da Barbearia</CardTitle></CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label>Nome</Label>
              <Input value={editName} onChange={(e) => setEditName(e.target.value)} />
            </div>

            <div className="space-y-2">
              <Label className="flex items-center gap-2">
                <Link2 className="h-3.5 w-3.5" /> Slug (URL)
              </Label>
              <Input value={editSlug} onChange={(e) => setEditSlug(e.target.value)} />
              {slugAvailable === true && <p className="text-xs text-emerald-500 inline-flex items-center gap-1"><CheckCircle className="h-3.5 w-3.5" /> Disponível</p>}
              {slugAvailable === false && <p className="text-xs text-destructive inline-flex items-center gap-1"><XCircle className="h-3.5 w-3.5" /> Indisponível</p>}
              <p className="text-xs text-muted-foreground">Link público: /{editSlug}</p>
            </div>

            <div className="flex items-center justify-between">
              <Label>Ativo</Label>
              <Switch checked={isActive} onCheckedChange={setIsActive} />
            </div>

            <div className="text-sm text-muted-foreground space-y-1">
              <p>Criado em: {format(new Date(tenant.created_at), "dd/MM/yyyy")}</p>
              <p>Trial até: {tenant.trial_ends_at ? format(new Date(tenant.trial_ends_at), "dd/MM/yyyy HH:mm") : "—"}</p>
              <p>Vencimento: {tenant.billing_due_date ? format(new Date(tenant.billing_due_date), "dd/MM/yyyy") : "—"}</p>
            </div>
          </CardContent>
        </Card>

        {/* Actions */}
        <Card>
          <CardHeader><CardTitle className="text-base">Ações</CardTitle></CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label>Status</Label>
              <Select value={newStatus} onValueChange={setNewStatus}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="trial">Trial</SelectItem>
                  <SelectItem value="active">Ativo</SelectItem>
                  <SelectItem value="past_due">Em Atraso</SelectItem>
                  <SelectItem value="blocked">Bloqueado</SelectItem>
                  <SelectItem value="canceled">Cancelado</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label>Plano</Label>
              <Select value={newPlanId} onValueChange={setNewPlanId}>
                <SelectTrigger><SelectValue placeholder="Selecione um plano" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">Nenhum</SelectItem>
                  {plans.map((p) => <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>

            <Button onClick={handleSave} className="w-full gap-2"><Save className="h-4 w-4" /> Salvar alterações</Button>

            <div className="flex gap-2">
              <Input type="number" placeholder="Dias" value={trialDays} onChange={(e) => setTrialDays(e.target.value)} className="w-24" />
              <Button variant="outline" onClick={handleExtendTrial} className="flex-1">Estender Trial</Button>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Users */}
      <Card>
        <CardHeader><CardTitle className="text-base">Usuários Vinculados</CardTitle></CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Nome</TableHead>
                <TableHead>Role</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Ações</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {tenantUsers.length === 0 ? (
                <TableRow><TableCell colSpan={4} className="text-center text-muted-foreground py-6">Nenhum usuário vinculado.</TableCell></TableRow>
              ) : tenantUsers.map((u) => (
                <TableRow key={u.user_id}>
                  <TableCell>
                    <div>
                      <span className="font-medium">{u.full_name}</span>
                      <span className="block text-xs text-muted-foreground">{u.phone || "—"}</span>
                    </div>
                  </TableCell>
                  <TableCell><Badge variant={u.role === "admin" ? "default" : "outline"} className="text-xs capitalize">{u.role}</Badge></TableCell>
                  <TableCell>
                    <Badge variant={u.status === "active" ? "outline" : u.status === "pending" ? "outline" : "destructive"}
                      className={`text-xs ${u.status === "pending" ? "bg-amber-500/20 text-amber-500 border-amber-500/30" : ""}`}>
                      {u.status === "active" ? "Ativo" : u.status === "pending" ? "Pendente" : "Desativado"}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-right">
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button size="sm" variant="ghost" className="h-8 w-8 p-0" disabled={actionLoading === u.user_id}>
                          <MoreVertical className="h-4 w-4" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        {u.status === "pending" && (
                          <>
                            <DropdownMenuItem onClick={() => handleUserAction(u.user_id, "approve-user")} className="text-emerald-600">
                              <CheckCircle className="h-4 w-4 mr-2" /> Aprovar
                            </DropdownMenuItem>
                            <DropdownMenuSeparator />
                          </>
                        )}
                        <DropdownMenuItem onClick={() => openPasswordDialog(u)}>
                          <KeyRound className="h-4 w-4 mr-2" /> Reset Senha
                        </DropdownMenuItem>
                        {u.role !== "admin" && (
                          <DropdownMenuItem onClick={() => handleUserAction(u.user_id, "change-user-role", { barbershop_id: id, new_role: "admin" })}>
                            <ShieldCheck className="h-4 w-4 mr-2" /> Tornar Admin
                          </DropdownMenuItem>
                        )}
                        {u.role !== "staff" && u.role !== "client" && (
                          <DropdownMenuItem onClick={() => handleUserAction(u.user_id, "change-user-role", { barbershop_id: id, new_role: "staff" })}>
                            <ShieldCheck className="h-4 w-4 mr-2" /> Tornar Staff
                          </DropdownMenuItem>
                        )}
                        <DropdownMenuSeparator />
                        {u.status === "active" ? (
                          <DropdownMenuItem onClick={() => handleUserAction(u.user_id, "disable-user")} className="text-destructive">
                            <UserX className="h-4 w-4 mr-2" /> Desativar
                          </DropdownMenuItem>
                        ) : u.status !== "pending" && (
                          <DropdownMenuItem onClick={() => handleUserAction(u.user_id, "enable-user")}>
                            <UserCheck className="h-4 w-4 mr-2" /> Reativar
                          </DropdownMenuItem>
                        )}
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* History */}
      <Card>
        <CardHeader><CardTitle className="text-base">Histórico de Alterações</CardTitle></CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Data</TableHead>
                <TableHead>Status Anterior</TableHead>
                <TableHead>Novo Status</TableHead>
                <TableHead>Motivo</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {history.length === 0 ? (
                <TableRow><TableCell colSpan={4} className="text-center text-muted-foreground py-6">Nenhum registro.</TableCell></TableRow>
              ) : history.map((h) => (
                <TableRow key={h.id}>
                  <TableCell className="text-sm">{format(new Date(h.created_at), "dd/MM/yyyy HH:mm")}</TableCell>
                  <TableCell>{h.old_status ? <TenantStatusBadge status={h.old_status} /> : "—"}</TableCell>
                  <TableCell>{h.new_status ? <TenantStatusBadge status={h.new_status} /> : "—"}</TableCell>
                  <TableCell className="text-sm text-muted-foreground">{h.reason || "—"}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* Delete Confirmation Dialog */}
      <Dialog open={deleteOpen} onOpenChange={setDeleteOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-destructive">
              <AlertTriangle className="h-5 w-5" /> Excluir Barbearia
            </DialogTitle>
            <DialogDescription>
              Esta ação irá desativar permanentemente a barbearia <strong>{tenant.name}</strong>. Os dados serão mantidos mas a barbearia não aparecerá mais no sistema.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            <Label>Digite o nome da barbearia para confirmar:</Label>
            <Input value={deleteConfirmName} onChange={(e) => setDeleteConfirmName(e.target.value)} placeholder={tenant.name} />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => { setDeleteOpen(false); setDeleteConfirmName(""); }}>Cancelar</Button>
            <Button variant="destructive" onClick={handleDelete} disabled={deleteConfirmName !== tenant.name}>
              <Trash2 className="h-4 w-4 mr-2" /> Excluir Definitivamente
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
                  <RadioGroupItem value="generate" id="gen-tenant" className="mt-0.5" />
                  <div>
                    <Label htmlFor="gen-tenant" className="font-medium cursor-pointer">Gerar senha automática</Label>
                    <p className="text-xs text-muted-foreground mt-0.5">Uma senha forte de 12 caracteres será gerada automaticamente</p>
                  </div>
                </div>
                <div className="flex items-start gap-3 rounded-lg border border-border p-3 cursor-pointer hover:bg-muted/50" onClick={() => setPasswordMode("custom")}>
                  <RadioGroupItem value="custom" id="cust-tenant" className="mt-0.5" />
                  <div className="flex-1">
                    <Label htmlFor="cust-tenant" className="font-medium cursor-pointer">Definir senha personalizada</Label>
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

export default OwnerTenantDetailPage;
