import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Label } from "@/components/ui/label";
import { Plus, Pencil, Star, Package, Infinity, Crown } from "lucide-react";
import { toast } from "sonner";
import { ScrollArea } from "@/components/ui/scroll-area";

type PlanLimits = {
  barbers?: number | null;
  services?: number | null;
  whatsapp?: boolean;
  gallery?: boolean;
  products?: boolean;
  reports?: boolean;
  recurring_appointments?: boolean;
};

type Plan = {
  id: string;
  name: string;
  price: number;
  limits: PlanLimits;
  recommended: boolean;
  is_active: boolean;
  has_trial: boolean;
};

type FormState = {
  name: string;
  price: number;
  limits: PlanLimits;
  recommended: boolean;
  is_active: boolean;
  has_trial: boolean;
};

const defaultLimits: PlanLimits = {
  barbers: 3,
  services: 10,
  whatsapp: false,
  gallery: true,
  products: false,
  reports: false,
  recurring_appointments: false,
};

const emptyForm: FormState = {
  name: "",
  price: 0,
  limits: { ...defaultLimits },
  recommended: false,
  is_active: true,
  has_trial: false,
};

const featureDescriptions: Record<string, string> = {
  whatsapp: "Envio automático de lembretes e confirmações",
  gallery: "Galeria de fotos antes/depois dos cortes",
  products: "Loja online de produtos para venda",
  reports: "Relatórios financeiros e de desempenho",
  recurring_appointments: "Agendamentos automáticos semanais/mensais",
};

const featureLabels: { key: keyof PlanLimits; label: string }[] = [
  { key: "whatsapp", label: "Notificações WhatsApp" },
  { key: "gallery", label: "Galeria de Fotos" },
  { key: "products", label: "Loja de Produtos" },
  { key: "reports", label: "Relatórios Avançados" },
  { key: "recurring_appointments", label: "Agendamento Recorrente" },
];

const formatLimits = (limits: PlanLimits) => {
  const parts: string[] = [];
  if (limits.barbers === null || limits.barbers === undefined) {
    parts.push("∞ prof.");
  } else if (limits.barbers) {
    parts.push(`${limits.barbers} prof.`);
  }
  if (limits.services === null || limits.services === undefined) {
    parts.push("∞ serv.");
  } else if (limits.services) {
    parts.push(`${limits.services} serv.`);
  }
  const features = [
    limits.whatsapp && "WhatsApp",
    limits.gallery && "Galeria",
    limits.products && "Produtos",
    limits.reports && "Relatórios",
    limits.recurring_appointments && "Recorrência",
  ].filter(Boolean);
  if (features.length) parts.push(features.join(", "));
  return parts.join(" · ") || "—";
};

const OwnerPlansPage = () => {
  const [plans, setPlans] = useState<Plan[]>([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<string | null>(null);
  const [form, setForm] = useState<FormState>(emptyForm);
  const [unlimitedBarbers, setUnlimitedBarbers] = useState(false);
  const [unlimitedServices, setUnlimitedServices] = useState(false);

  const fetchPlans = async () => {
    const { data } = await supabase.from("plans").select("*").order("price");
    setPlans((data as Plan[]) || []);
    setLoading(false);
  };

  useEffect(() => { fetchPlans(); }, []);

  const openNew = () => {
    setEditing(null);
    setForm({ ...emptyForm, limits: { ...defaultLimits } });
    setUnlimitedBarbers(false);
    setUnlimitedServices(false);
    setOpen(true);
  };

  const openEdit = (p: Plan) => {
    setEditing(p.id);
    const raw = p.limits as any;
    const barbersIsUnlimited = raw?.barbers === null || raw?.barbers === undefined;
    const servicesIsUnlimited = raw?.services === null || raw?.services === undefined;
    setUnlimitedBarbers(barbersIsUnlimited);
    setUnlimitedServices(servicesIsUnlimited);
    const limits: PlanLimits = {
      barbers: barbersIsUnlimited ? null : (raw?.barbers ?? 3),
      services: servicesIsUnlimited ? null : (raw?.services ?? 10),
      whatsapp: !!raw?.whatsapp,
      gallery: raw?.gallery !== false,
      products: !!raw?.products,
      reports: !!raw?.reports,
      recurring_appointments: !!raw?.recurring_appointments,
    };
    setForm({ name: p.name, price: p.price, limits, recommended: p.recommended, is_active: p.is_active, has_trial: p.has_trial ?? false });
    setOpen(true);
  };

  const handleSave = async () => {
    if (!form.name) { toast.error("Nome é obrigatório"); return; }
    const limitsToSave = {
      ...form.limits,
      barbers: unlimitedBarbers ? null : (form.limits.barbers ?? 3),
      services: unlimitedServices ? null : (form.limits.services ?? 10),
    };
    const payload = {
      name: form.name,
      price: Number(form.price),
      limits: limitsToSave as any,
      recommended: form.recommended,
      is_active: form.is_active,
      has_trial: form.has_trial,
    };

    try {
      if (editing) {
        const { error } = await supabase.from("plans").update(payload).eq("id", editing);
        if (error) throw error;
        toast.success("Plano atualizado");
      } else {
        const { error } = await supabase.from("plans").insert(payload);
        if (error) throw error;
        toast.success("Plano criado");
      }
      setOpen(false);
      fetchPlans();
    } catch { toast.error("Erro ao salvar plano"); }
  };

  const toggleActive = async (p: Plan) => {
    await supabase.from("plans").update({ is_active: !p.is_active }).eq("id", p.id);
    fetchPlans();
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Planos SaaS</h1>
          <p className="text-sm text-muted-foreground">Gerencie os planos oferecidos aos tenants</p>
        </div>
        <Button onClick={openNew} className="gap-2"><Plus className="h-4 w-4" /> Novo Plano</Button>
      </div>

      <Card>
        <CardContent className="p-0">
          {loading ? (
            <div className="p-4 space-y-3">
              {Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-12 w-full" />)}
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Nome</TableHead>
                  <TableHead>Preço</TableHead>
                  <TableHead>Recursos</TableHead>
                  <TableHead>Destaque</TableHead>
                  <TableHead>Ativo</TableHead>
                  <TableHead className="text-right">Ações</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {plans.map((p) => (
                  <TableRow key={p.id} className={p.recommended ? "border-l-2 border-l-primary" : ""}>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <Package className="h-4 w-4 text-muted-foreground" />
                        <span className="font-medium">{p.name}</span>
                      </div>
                    </TableCell>
                    <TableCell className="font-semibold">R$ {Number(p.price).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</TableCell>
                    <TableCell className="text-xs text-muted-foreground max-w-[250px]">
                      {formatLimits(p.limits)}
                    </TableCell>
                    <TableCell>
                      {p.recommended && (
                        <Badge className="bg-primary/20 text-primary border-primary/30 gap-1">
                          <Star className="h-3 w-3" /> Recomendado
                        </Badge>
                      )}
                    </TableCell>
                    <TableCell>
                      <Switch checked={p.is_active} onCheckedChange={() => toggleActive(p)} />
                    </TableCell>
                    <TableCell className="text-right">
                      <Button size="sm" variant="ghost" onClick={() => openEdit(p)}><Pencil className="h-4 w-4" /></Button>
                    </TableCell>
                  </TableRow>
                ))}
                {plans.length === 0 && (
                  <TableRow><TableCell colSpan={6} className="text-center text-muted-foreground py-8">Nenhum plano cadastrado.</TableCell></TableRow>
                )}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-lg max-h-[90vh] p-0">
          <DialogHeader className="p-6 pb-0">
            <DialogTitle>{editing ? "Editar Plano" : "Novo Plano"}</DialogTitle>
          </DialogHeader>
          <ScrollArea className="max-h-[calc(90vh-140px)] px-6">
            <div className="space-y-6 pb-4">
              {/* Seção 1: Informações do Plano */}
              <div className="space-y-4">
                <p className="text-sm font-semibold text-foreground flex items-center gap-2">
                  <Package className="h-4 w-4" /> Informações do Plano
                </p>
                <div className="space-y-2">
                  <Label>Nome do Plano</Label>
                  <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Ex: Pro" />
                </div>
                <div className="space-y-1">
                  <Label>Preço Mensal (R$)</Label>
                  <Input type="number" value={form.price} onChange={(e) => setForm({ ...form, price: Number(e.target.value) })} min={0} step={0.01} />
                  <p className="text-xs text-muted-foreground">Valor cobrado mensalmente do tenant</p>
                </div>
                <div className="flex items-center justify-between">
                  <div>
                    <Label className="text-sm">Plano Recomendado</Label>
                    <p className="text-xs text-muted-foreground">Destacado na listagem</p>
                  </div>
                  <Switch checked={form.recommended} onCheckedChange={(v) => setForm({ ...form, recommended: v })} />
                </div>
                <div className="flex items-center justify-between">
                  <div>
                    <Label className="text-sm">Teste Grátis</Label>
                    <p className="text-xs text-muted-foreground">Exibir badge "Teste grátis disponível" neste plano</p>
                  </div>
                  <Switch checked={form.has_trial} onCheckedChange={(v) => setForm({ ...form, has_trial: v })} />
                </div>
                <div className="flex items-center justify-between">
                  <Label className="text-sm">Ativo</Label>
                  <Switch checked={form.is_active} onCheckedChange={(v) => setForm({ ...form, is_active: v })} />
                </div>
              </div>

              {/* Seção 2: Limites Quantitativos */}
              <div className="space-y-4 pt-2 border-t border-border">
                <div>
                  <p className="text-sm font-semibold text-foreground">Limites Quantitativos</p>
                  <p className="text-xs text-muted-foreground">Define quantos recursos o tenant pode criar</p>
                </div>

                {/* Profissionais */}
                <div className="space-y-2 rounded-lg border border-border p-3">
                  <div className="flex items-center justify-between">
                    <Label className="text-sm">Máx. Profissionais</Label>
                    <div className="flex items-center gap-2">
                      <span className="text-xs text-muted-foreground">Ilimitado</span>
                      <Switch
                        checked={unlimitedBarbers}
                        onCheckedChange={(v) => {
                          setUnlimitedBarbers(v);
                          if (v) setForm(prev => ({ ...prev, limits: { ...prev.limits, barbers: null } }));
                          else setForm(prev => ({ ...prev, limits: { ...prev.limits, barbers: 3 } }));
                        }}
                      />
                    </div>
                  </div>
                  {unlimitedBarbers ? (
                    <div className="flex items-center gap-2 text-sm text-primary">
                      <Infinity className="h-4 w-4" /> Sem limite de profissionais
                    </div>
                  ) : (
                    <Input
                      type="number"
                      className="w-24 h-8 text-center"
                      value={form.limits.barbers ?? 3}
                      onChange={(e) => setForm(prev => ({ ...prev, limits: { ...prev.limits, barbers: Number(e.target.value) } }))}
                      min={1}
                    />
                  )}
                </div>

                {/* Serviços */}
                <div className="space-y-2 rounded-lg border border-border p-3">
                  <div className="flex items-center justify-between">
                    <Label className="text-sm">Máx. Serviços</Label>
                    <div className="flex items-center gap-2">
                      <span className="text-xs text-muted-foreground">Ilimitado</span>
                      <Switch
                        checked={unlimitedServices}
                        onCheckedChange={(v) => {
                          setUnlimitedServices(v);
                          if (v) setForm(prev => ({ ...prev, limits: { ...prev.limits, services: null } }));
                          else setForm(prev => ({ ...prev, limits: { ...prev.limits, services: 10 } }));
                        }}
                      />
                    </div>
                  </div>
                  {unlimitedServices ? (
                    <div className="flex items-center gap-2 text-sm text-primary">
                      <Infinity className="h-4 w-4" /> Sem limite de serviços
                    </div>
                  ) : (
                    <Input
                      type="number"
                      className="w-24 h-8 text-center"
                      value={form.limits.services ?? 10}
                      onChange={(e) => setForm(prev => ({ ...prev, limits: { ...prev.limits, services: Number(e.target.value) } }))}
                      min={1}
                    />
                  )}
                </div>
              </div>

              {/* Seção 3: Recursos Premium */}
              <div className="space-y-4 pt-2 border-t border-border">
                <div>
                  <p className="text-sm font-semibold text-foreground flex items-center gap-2">
                    <Crown className="h-4 w-4 text-primary" /> Recursos Premium
                  </p>
                  <p className="text-xs text-muted-foreground">Funcionalidades adicionais incluídas neste plano</p>
                </div>
                {featureLabels.map((f) => (
                  <div key={f.key} className="flex items-center justify-between rounded-lg border border-border p-3">
                    <div className="space-y-0.5">
                      <Label className="text-sm">{f.label}</Label>
                      <p className="text-xs text-muted-foreground">{featureDescriptions[f.key] || ""}</p>
                    </div>
                    <Switch
                      checked={!!(form.limits as any)[f.key]}
                      onCheckedChange={(v) => setForm(prev => ({ ...prev, limits: { ...prev.limits, [f.key]: v } }))}
                    />
                  </div>
                ))}
              </div>
            </div>
          </ScrollArea>
          <DialogFooter className="p-6 pt-2 border-t border-border">
            <Button variant="outline" onClick={() => setOpen(false)}>Cancelar</Button>
            <Button onClick={handleSave}>Salvar</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default OwnerPlansPage;
