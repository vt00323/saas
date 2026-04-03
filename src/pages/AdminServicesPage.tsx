import { useState, useEffect, useMemo } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useTenant } from "@/contexts/TenantContext";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Search, Plus, Edit2, Trash2, Save, X, Scissors, ChevronDown, ImageIcon, Upload } from "lucide-react";
import { useTenantPlan } from "@/hooks/useTenantPlan";

type Service = {
  id: string;
  name: string;
  description: string | null;
  price: number;
  duration_minutes: number;
  is_active: boolean;
  photo_url: string | null;
  display_order: number | null;
  available_for_all: boolean;
  weekly_prices: Record<string, number> | null;
};

const DAYS = ["Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado", "Domingo"];

const AdminServicesPage = () => {
  const { toast } = useToast();
  const { isAtLimit, getLimit } = useTenantPlan();
  const { barbershopId } = useTenant();
  const [services, setServices] = useState<Service[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [mode, setMode] = useState<"list" | "form">("list");
  const [editing, setEditing] = useState<Service | null>(null);

  // Form state
  const [name, setName] = useState("");
  const [price, setPrice] = useState("");
  const [duration, setDuration] = useState("");
  const [displayOrder, setDisplayOrder] = useState("");
  const [isActive, setIsActive] = useState(true);
  const [availableForAll, setAvailableForAll] = useState(true);
  const [weeklyPricesOpen, setWeeklyPricesOpen] = useState(false);
  const [weeklyPrices, setWeeklyPrices] = useState<Record<string, string>>({});

  useEffect(() => { fetchServices(); }, []);

  const fetchServices = async () => {
    setLoading(true);
    if (!barbershopId) { setLoading(false); return; }
    const { data, error } = await supabase.from("services").select("*").eq("barbershop_id", barbershopId).order("name");
    if (error) toast({ title: "Erro", description: error.message, variant: "destructive" });
    setServices((data as unknown as Service[]) || []);
    setLoading(false);
  };

  const filtered = useMemo(() => {
    if (!search.trim()) return services;
    const q = search.toLowerCase();
    return services.filter(s => s.name.toLowerCase().includes(q));
  }, [services, search]);

  const openNew = () => {
    if (isAtLimit("services", services.length)) {
      const max = getLimit("services");
      toast({
        title: "Limite atingido",
        description: `Seu plano permite no máximo ${max} serviços. Faça upgrade para adicionar mais.`,
        variant: "destructive",
      });
      return;
    }
    setEditing(null);
    setName("");
    setPrice("");
    setDuration("");
    setDisplayOrder("");
    setIsActive(true);
    setAvailableForAll(true);
    setWeeklyPrices({});
    setWeeklyPricesOpen(false);
    setMode("form");
  };

  const openEdit = (s: Service) => {
    setEditing(s);
    setName(s.name);
    setPrice(String(s.price));
    setDuration(String(s.duration_minutes));
    setDisplayOrder(s.display_order ? String(s.display_order) : "");
    setIsActive(s.is_active);
    setAvailableForAll(s.available_for_all);
    const wp: Record<string, string> = {};
    if (s.weekly_prices) {
      Object.entries(s.weekly_prices).forEach(([k, v]) => { wp[k] = String(v); });
    }
    setWeeklyPrices(wp);
    setWeeklyPricesOpen(Object.keys(wp).length > 0);
    setMode("form");
  };

  const handleSave = async () => {
    if (!name.trim()) {
      toast({ title: "Nome é obrigatório", variant: "destructive" });
      return;
    }

    const wpClean: Record<string, number> = {};
    Object.entries(weeklyPrices).forEach(([k, v]) => {
      const num = Number(v);
      if (num > 0) wpClean[k] = num;
    });

    const payload: Record<string, unknown> = {
      name: name.trim(),
      price: Number(price) || 0,
      duration_minutes: Number(duration) || 30,
      display_order: displayOrder ? Number(displayOrder) : null,
      is_active: isActive,
      available_for_all: availableForAll,
      weekly_prices: Object.keys(wpClean).length > 0 ? wpClean : null,
      barbershop_id: barbershopId!,
    };

    if (editing) {
      const { error } = await supabase.from("services").update(payload as any).eq("id", editing.id);
      if (error) { toast({ title: "Erro", description: error.message, variant: "destructive" }); return; }
      toast({ title: "Serviço atualizado!" });
    } else {
      const { error } = await supabase.from("services").insert(payload as any);
      if (error) { toast({ title: "Erro", description: error.message, variant: "destructive" }); return; }
      toast({ title: "Serviço adicionado!" });
    }
    setMode("list");
    fetchServices();
  };

  const handleDelete = async (id: string) => {
    const { error } = await supabase.from("services").delete().eq("id", id);
    if (error) { toast({ title: "Erro", description: error.message, variant: "destructive" }); return; }
    toast({ title: "Serviço removido!" });
    fetchServices();
  };

  if (mode === "form") {
    return (
      <div className="space-y-6">
        <Card className="bg-card border-border">
          <CardContent className="p-6 space-y-6">
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-bold">{editing ? "Editar serviço" : "Adicionar serviço"}</h2>
              <Button size="icon" variant="ghost" onClick={handleSave}>
                <Save size={20} />
              </Button>
            </div>

            <div className="space-y-5">
              <div>
                <Label className="italic text-muted-foreground">Nome:</Label>
                <Input value={name} onChange={(e) => setName(e.target.value)} className="mt-1" />
              </div>

              <div>
                <Label className="italic text-muted-foreground">Foto do Serviço:</Label>
                <div className="flex items-center gap-4 mt-1">
                  <div className="w-24 h-24 rounded-lg bg-muted flex items-center justify-center border border-border">
                    <ImageIcon size={32} className="text-muted-foreground" />
                  </div>
                  <Button variant="outline" className="gap-2" disabled>
                    <Upload size={16} /> Enviar foto
                  </Button>
                </div>
                <p className="text-xs text-muted-foreground mt-1">A foto será exibida na página de agendamento</p>
              </div>

              <div>
                <Label className="italic text-muted-foreground font-semibold">Preço Base:</Label>
                <Input
                  type="number"
                  step="0.01"
                  value={price}
                  onChange={(e) => setPrice(e.target.value)}
                  placeholder="R$ 0,00"
                  className="mt-1"
                />
                <p className="text-xs text-muted-foreground mt-1">Preço padrão usado quando não há preço específico para o dia da semana</p>
              </div>

              <Collapsible open={weeklyPricesOpen} onOpenChange={setWeeklyPricesOpen}>
                <CollapsibleTrigger className="flex items-center gap-2 font-semibold italic text-muted-foreground">
                  Preços por Dia da Semana (Opcional)
                  <ChevronDown size={16} className={`transition-transform ${weeklyPricesOpen ? "rotate-180" : ""}`} />
                </CollapsibleTrigger>
                <CollapsibleContent className="mt-3 space-y-2">
                  {DAYS.map(day => (
                    <div key={day} className="flex items-center gap-3">
                      <span className="text-sm w-24 text-muted-foreground">{day}</span>
                      <Input
                        type="number"
                        step="0.01"
                        placeholder="R$ 0,00"
                        value={weeklyPrices[day] || ""}
                        onChange={(e) => setWeeklyPrices(prev => ({ ...prev, [day]: e.target.value }))}
                        className="flex-1"
                      />
                    </div>
                  ))}
                </CollapsibleContent>
              </Collapsible>

              <div>
                <Label className="italic text-muted-foreground font-semibold">Tempo (em minutos):</Label>
                <Input
                  type="number"
                  value={duration}
                  onChange={(e) => setDuration(e.target.value)}
                  className="mt-1"
                />
              </div>

              <div>
                <Label className="italic text-muted-foreground font-semibold">Ordem de Exibição:</Label>
                <Input
                  value={displayOrder}
                  onChange={(e) => setDisplayOrder(e.target.value)}
                  placeholder="Deixe vazio para usar ordem padrão (ID)"
                  className="mt-1"
                />
                <p className="text-xs text-muted-foreground mt-1">Quanto menor o número, mais prioritário na lista. Deixe vazio para usar ordem padrão.</p>
              </div>

              <div className="flex items-center gap-3">
                <Switch checked={isActive} onCheckedChange={setIsActive} />
                <div>
                  <Label className="font-semibold">Serviço Disponível</Label>
                  <p className="text-xs text-muted-foreground">Quando desativado, o serviço não aparecerá na agenda</p>
                </div>
              </div>

              <div className="flex items-center gap-3">
                <Switch checked={availableForAll} onCheckedChange={setAvailableForAll} />
                <Label className="font-semibold">Disponível para todos os profissionais</Label>
              </div>
            </div>

            <div className="flex gap-3 justify-center pt-2">
              <Button variant="outline" onClick={() => setMode("list")} className="gap-2">
                <X size={16} /> VOLTAR
              </Button>
              <Button onClick={handleSave} className="gap-2 bg-primary text-primary-foreground hover:bg-primary/90">
                <Save size={16} /> SALVAR
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Serviços</h1>
        <Button onClick={openNew} className="bg-primary text-primary-foreground hover:bg-primary/90">
          <Plus size={16} className="mr-1" /> Adicionar
        </Button>
      </div>

      <Card className="bg-card border-border">
        <CardContent className="p-4 space-y-4">
          <div className="relative">
            <Search size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
            <Input placeholder="Pesquisar serviço..." value={search} onChange={(e) => setSearch(e.target.value)} className="pl-10" />
          </div>

          <div className="rounded-lg border border-border overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow className="border-border">
                  <TableHead>Nome</TableHead>
                  <TableHead>Preço</TableHead>
                  <TableHead>Duração</TableHead>
                  <TableHead className="hidden md:table-cell">Status</TableHead>
                  <TableHead className="text-right">Ações</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loading ? (
                  <TableRow><TableCell colSpan={5} className="text-center py-8 text-muted-foreground">Carregando...</TableCell></TableRow>
                ) : filtered.length === 0 ? (
                  <TableRow><TableCell colSpan={5} className="text-center py-8 text-muted-foreground">Nenhum serviço encontrado.</TableCell></TableRow>
                ) : (
                  filtered.map((s) => (
                    <TableRow key={s.id} className="border-border">
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center">
                            <Scissors size={14} className="text-primary" />
                          </div>
                          <span className="font-medium">{s.name}</span>
                        </div>
                      </TableCell>
                      <TableCell className="font-medium">R$ {Number(s.price).toFixed(2)}</TableCell>
                      <TableCell>{s.duration_minutes} min</TableCell>
                      <TableCell className="hidden md:table-cell">
                        <span className={`text-xs px-2 py-0.5 rounded-full ${s.is_active ? "bg-green-500/10 text-green-500" : "bg-destructive/10 text-destructive"}`}>
                          {s.is_active ? "Ativo" : "Inativo"}
                        </span>
                      </TableCell>
                      <TableCell className="text-right">
                        <Button size="icon" variant="ghost" onClick={() => openEdit(s)}><Edit2 size={16} /></Button>
                        <Button size="icon" variant="ghost" className="text-destructive" onClick={() => handleDelete(s.id)}><Trash2 size={16} /></Button>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
          <p className="text-sm text-muted-foreground">Exibindo {filtered.length} resultado{filtered.length !== 1 ? "s" : ""}</p>
        </CardContent>
      </Card>
    </div>
  );
};

export default AdminServicesPage;
