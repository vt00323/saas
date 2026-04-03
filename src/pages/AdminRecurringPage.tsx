import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useTenant } from "@/contexts/TenantContext";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { Plus, X, Trash2, Check, Search, Edit2, CalendarDays } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import FeatureGate from "@/components/admin/FeatureGate";

type Barber = { id: string; name: string };
type Service = { id: string; name: string; price: number; duration_minutes: number };

type RecurringAppointment = {
  id: string;
  client_name: string;
  client_phone: string | null;
  barber_id: string | null;
  service_id: string | null;
  day_of_week: number;
  preferred_time: string;
  recurrence_type: string;
  is_active: boolean;
  notes: string | null;
  barbers?: { name: string } | null;
  services?: { name: string; price: number } | null;
};

const DAYS = ["Domingo", "Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado"];
const RECURRENCE_LABELS: Record<string, string> = { weekly: "Semanal", biweekly: "Quinzenal", monthly: "Mensal" };

const AdminRecurringPage = () => {
  const { toast } = useToast();
  const { barbershopId } = useTenant();
  const [items, setItems] = useState<RecurringAppointment[]>([]);
  const [barbers, setBarbers] = useState<Barber[]>([]);
  const [services, setServices] = useState<Service[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [clientName, setClientName] = useState("");
  const [clientPhone, setClientPhone] = useState("");
  const [barberId, setBarberId] = useState("");
  const [serviceId, setServiceId] = useState("");
  const [dayOfWeek, setDayOfWeek] = useState("1");
  const [preferredTime, setPreferredTime] = useState("09:00");
  const [recurrenceType, setRecurrenceType] = useState("weekly");
  const [notes, setNotes] = useState("");

  const fetchItems = async () => {
    if (!barbershopId) return;
    const { data } = await supabase
      .from("recurring_appointments")
      .select("*, barbers(name), services(name, price)")
      .eq("barbershop_id", barbershopId)
      .order("day_of_week", { ascending: true });
    if (data) setItems(data as RecurringAppointment[]);
  };

  useEffect(() => {
    const load = async () => {
      await Promise.all([
        fetchItems(),
        supabase.from("barbers").select("id, name").eq("is_active", true).eq("barbershop_id", barbershopId!).then(r => { if (r.data) setBarbers(r.data); }),
        supabase.from("services").select("id, name, price, duration_minutes").eq("is_active", true).eq("barbershop_id", barbershopId!).then(r => { if (r.data) setServices(r.data); }),
      ]);
      setLoading(false);
    };
    load();
  }, []);

  const filtered = items.filter(i => i.client_name.toLowerCase().includes(search.toLowerCase()));
  const activeCount = items.filter(i => i.is_active).length;

  const resetForm = () => {
    setClientName(""); setClientPhone(""); setBarberId(""); setServiceId("");
    setDayOfWeek("1"); setPreferredTime("09:00"); setRecurrenceType("weekly"); setNotes("");
    setEditingId(null); setShowForm(false);
  };

  const handleEdit = (item: RecurringAppointment) => {
    setEditingId(item.id);
    setClientName(item.client_name);
    setClientPhone(item.client_phone || "");
    setBarberId(item.barber_id || "");
    setServiceId(item.service_id || "");
    setDayOfWeek(String(item.day_of_week));
    setPreferredTime(item.preferred_time.slice(0, 5));
    setRecurrenceType(item.recurrence_type);
    setNotes(item.notes || "");
    setShowForm(true);
  };

  const handleSave = async () => {
    if (!clientName.trim() || !serviceId || !barberId) {
      toast({ title: "Preencha cliente, profissional e serviço", variant: "destructive" });
      return;
    }
    const payload = {
      client_name: clientName.trim(),
      client_phone: clientPhone.trim() || null,
      barber_id: barberId || null,
      service_id: serviceId || null,
      day_of_week: parseInt(dayOfWeek),
      preferred_time: preferredTime,
      recurrence_type: recurrenceType,
      notes: notes.trim() || null,
      barbershop_id: barbershopId!,
    };

    if (editingId) {
      const { error } = await supabase.from("recurring_appointments").update(payload).eq("id", editingId);
      if (error) { toast({ title: "Erro", description: error.message, variant: "destructive" }); return; }
      toast({ title: "Agendamento recorrente atualizado!" });
    } else {
      const { error } = await supabase.from("recurring_appointments").insert(payload);
      if (error) { toast({ title: "Erro", description: error.message, variant: "destructive" }); return; }
      toast({ title: "Agendamento recorrente criado!" });
    }
    resetForm();
    fetchItems();
  };

  const handleToggleActive = async (id: string, currentActive: boolean) => {
    await supabase.from("recurring_appointments").update({ is_active: !currentActive }).eq("id", id);
    fetchItems();
  };

  const handleDelete = async (id: string) => {
    await supabase.from("recurring_appointments").delete().eq("id", id);
    fetchItems();
  };

  if (loading) return <div className="flex items-center justify-center h-64 text-muted-foreground">Carregando...</div>;

  return (
    <FeatureGate feature="recurring_appointments">
      <div className="space-y-6">
        <div className="flex items-center justify-between flex-wrap gap-4">
          <div>
            <h1 className="text-2xl font-bold">Agendamentos Recorrentes</h1>
            <p className="text-muted-foreground text-sm">
              Configure agendamentos automáticos para clientes frequentes. {activeCount} ativo(s).
            </p>
          </div>
          <Button onClick={() => { resetForm(); setShowForm(true); }} className="gap-2">
            <Plus size={18} /> Novo Recorrente
          </Button>
        </div>

        {showForm && (
          <div className="bg-card border border-border rounded-xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-bold">{editingId ? "Editar" : "Novo"} Agendamento Recorrente</h2>
              <button onClick={resetForm}><X size={20} className="text-muted-foreground" /></button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div><Label>Nome do Cliente *</Label><Input value={clientName} onChange={e => setClientName(e.target.value)} placeholder="Nome" className="mt-1" /></div>
              <div><Label>Telefone</Label><Input value={clientPhone} onChange={e => setClientPhone(e.target.value)} placeholder="(00) 00000-0000" className="mt-1" /></div>
              <div><Label>Profissional *</Label><Select value={barberId} onValueChange={setBarberId}><SelectTrigger className="mt-1"><SelectValue placeholder="Selecione" /></SelectTrigger><SelectContent>{barbers.map(b => <SelectItem key={b.id} value={b.id}>{b.name}</SelectItem>)}</SelectContent></Select></div>
              <div><Label>Serviço *</Label><Select value={serviceId} onValueChange={setServiceId}><SelectTrigger className="mt-1"><SelectValue placeholder="Selecione" /></SelectTrigger><SelectContent>{services.map(s => <SelectItem key={s.id} value={s.id}>{s.name} - R$ {Number(s.price).toFixed(2)}</SelectItem>)}</SelectContent></Select></div>
              <div><Label>Dia da Semana *</Label><Select value={dayOfWeek} onValueChange={setDayOfWeek}><SelectTrigger className="mt-1"><SelectValue /></SelectTrigger><SelectContent>{DAYS.map((d, i) => <SelectItem key={i} value={String(i)}>{d}</SelectItem>)}</SelectContent></Select></div>
              <div><Label>Horário Preferido *</Label><Input type="time" value={preferredTime} onChange={e => setPreferredTime(e.target.value)} className="mt-1" /></div>
              <div><Label>Recorrência</Label><Select value={recurrenceType} onValueChange={setRecurrenceType}><SelectTrigger className="mt-1"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="weekly">Semanal</SelectItem><SelectItem value="biweekly">Quinzenal</SelectItem><SelectItem value="monthly">Mensal</SelectItem></SelectContent></Select></div>
            </div>
            <div><Label>Observações</Label><Textarea value={notes} onChange={e => setNotes(e.target.value)} placeholder="Preferências do cliente..." rows={2} className="mt-1" /></div>
            <Button onClick={handleSave} className="gap-2"><Check size={16} /> {editingId ? "Salvar" : "Criar"}</Button>
          </div>
        )}

        <div className="relative max-w-sm">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <Input value={search} onChange={e => setSearch(e.target.value)} placeholder="Buscar por cliente..." className="pl-9" />
        </div>

        <div className="space-y-3">
          {filtered.length === 0 && (
            <div className="bg-card border border-border rounded-xl p-8 text-center text-muted-foreground">
              Nenhum agendamento recorrente cadastrado
            </div>
          )}
          {filtered.map(item => (
            <div key={item.id} className={`bg-card border rounded-xl p-4 transition-colors ${item.is_active ? "border-border" : "border-border opacity-60"}`}>
              <div className="flex items-center justify-between flex-wrap gap-3">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <p className="font-semibold">{item.client_name}</p>
                    <Badge variant={item.is_active ? "default" : "secondary"}>{item.is_active ? "Ativo" : "Pausado"}</Badge>
                    <Badge variant="outline" className="text-xs">{RECURRENCE_LABELS[item.recurrence_type] || item.recurrence_type}</Badge>
                  </div>
                  <p className="text-sm text-muted-foreground mt-1">
                    <CalendarDays size={13} className="inline mr-1" />
                    {DAYS[item.day_of_week]} às {item.preferred_time.slice(0, 5)}
                    {item.barbers && ` · ${item.barbers.name}`}
                    {item.services && ` · ${item.services.name} (R$ ${Number(item.services.price).toFixed(2)})`}
                  </p>
                  {item.notes && <p className="text-xs text-muted-foreground mt-0.5">{item.notes}</p>}
                </div>
                <div className="flex items-center gap-2">
                  <Switch checked={item.is_active} onCheckedChange={() => handleToggleActive(item.id, item.is_active)} />
                  <Button size="sm" variant="ghost" onClick={() => handleEdit(item)}><Edit2 size={14} /></Button>
                  <Button size="sm" variant="ghost" className="text-destructive" onClick={() => handleDelete(item.id)}><Trash2 size={14} /></Button>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </FeatureGate>
  );
};

export default AdminRecurringPage;
