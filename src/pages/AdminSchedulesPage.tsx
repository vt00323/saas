import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useTenant } from "@/contexts/TenantContext";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Plus, Edit2, Trash2, Save, X } from "lucide-react";

const DAYS = ["Segunda-feira", "Terça-feira", "Quarta-feira", "Quinta-feira", "Sexta-feira", "Sábado", "Domingo"];
const DAY_INDEXES = [1, 2, 3, 4, 5, 6, 0]; // Mon-Sun mapped to day_of_week

type Barber = { id: string; name: string };
type DaySchedule = {
  id?: string;
  day_of_week: number;
  start_time: string;
  lunch_start: string;
  lunch_end: string;
  end_time: string;
  is_active: boolean;
};

type ScheduleGroup = {
  barber_id: string;
  barber_name: string;
  name: string;
  days: DaySchedule[];
};

const AdminSchedulesPage = () => {
  const { barbershopId } = useTenant();
  const [barbers, setBarbers] = useState<Barber[]>([]);
  const [scheduleGroups, setScheduleGroups] = useState<ScheduleGroup[]>([]);
  const [loading, setLoading] = useState(true);
  const [editingGroup, setEditingGroup] = useState<ScheduleGroup | null>(null);
  const [isCreating, setIsCreating] = useState(false);

  // New/Edit form
  const [selectedBarber, setSelectedBarber] = useState("");
  const [scheduleName, setScheduleName] = useState("");
  const [days, setDays] = useState<DaySchedule[]>([]);

  const { toast } = useToast();

  useEffect(() => {
    fetchBarbers();
    fetchSchedules();
  }, []);

  const fetchBarbers = async () => {
    if (!barbershopId) return;
    const { data } = await supabase.from("barbers").select("id, name").eq("is_active", true).eq("barbershop_id", barbershopId).order("name");
    setBarbers(data || []);
  };

  const fetchSchedules = async () => {
    setLoading(true);
    if (!barbershopId) { setLoading(false); return; }
    const { data, error } = await supabase
      .from("work_schedules")
      .select("*")
      .eq("barbershop_id", barbershopId)
      .order("barber_id")
      .order("day_of_week");
    if (error) { toast({ title: "Erro", description: error.message, variant: "destructive" }); }

    // Group by barber
    const groups: Record<string, ScheduleGroup> = {};
    for (const row of data || []) {
      if (!groups[row.barber_id]) {
        groups[row.barber_id] = {
          barber_id: row.barber_id,
          barber_name: "",
          name: row.name,
          days: [],
        };
      }
      groups[row.barber_id].days.push({
        id: row.id,
        day_of_week: row.day_of_week,
        start_time: row.start_time?.slice(0, 5) || "08:00",
        lunch_start: row.lunch_start?.slice(0, 5) || "12:00",
        lunch_end: row.lunch_end?.slice(0, 5) || "13:00",
        end_time: row.end_time?.slice(0, 5) || "18:00",
        is_active: row.is_active,
      });
    }

    setScheduleGroups(Object.values(groups));
    setLoading(false);
  };

  // Resolve barber names after both are loaded
  const getBarberName = (id: string) => barbers.find(b => b.id === id)?.name || "Barbeiro";

  const initDefaultDays = (): DaySchedule[] =>
    DAY_INDEXES.map(dow => ({
      day_of_week: dow,
      start_time: "08:00",
      lunch_start: "12:00",
      lunch_end: "13:00",
      end_time: "18:00",
      is_active: true,
    }));

  const openCreate = () => {
    setIsCreating(true);
    setEditingGroup(null);
    setSelectedBarber(barbers[0]?.id || "");
    setScheduleName("Expediente Padrão");
    setDays(initDefaultDays());
  };

  const openEdit = (group: ScheduleGroup) => {
    setIsCreating(false);
    setEditingGroup(group);
    setSelectedBarber(group.barber_id);
    setScheduleName(group.name);
    // Fill all 7 days, merging existing data
    const merged = DAY_INDEXES.map(dow => {
      const existing = group.days.find(d => d.day_of_week === dow);
      return existing || {
        day_of_week: dow,
        start_time: "08:00",
        lunch_start: "12:00",
        lunch_end: "13:00",
        end_time: "18:00",
        is_active: true,
      };
    });
    setDays(merged);
  };

  const cancelEdit = () => {
    setEditingGroup(null);
    setIsCreating(false);
  };

  const updateDay = (index: number, field: keyof DaySchedule, value: string) => {
    setDays(prev => prev.map((d, i) => i === index ? { ...d, [field]: value } : d));
  };

  const handleSave = async () => {
    if (!selectedBarber) { toast({ title: "Selecione um barbeiro", variant: "destructive" }); return; }

    // If editing, delete old rows for this barber first
    if (editingGroup) {
      const ids = editingGroup.days.filter(d => d.id).map(d => d.id!);
      if (ids.length > 0) {
        await supabase.from("work_schedules").delete().in("id", ids);
      }
    }

    // Insert all 7 days
    const rows = days.map(d => ({
      barber_id: selectedBarber,
      name: scheduleName.trim() || "Expediente Padrão",
      day_of_week: d.day_of_week,
      start_time: d.start_time,
      end_time: d.end_time,
      lunch_start: d.lunch_start,
      lunch_end: d.lunch_end,
      is_active: d.is_active,
      barbershop_id: barbershopId!,
    }));

    const { error } = await supabase.from("work_schedules").insert(rows);
    if (error) { toast({ title: "Erro", description: error.message, variant: "destructive" }); return; }
    toast({ title: editingGroup ? "Expediente atualizado!" : "Expediente criado!" });
    cancelEdit();
    fetchSchedules();
  };

  const handleDelete = async (group: ScheduleGroup) => {
    const ids = group.days.filter(d => d.id).map(d => d.id!);
    if (ids.length > 0) {
      await supabase.from("work_schedules").delete().in("id", ids);
    }
    toast({ title: "Expediente removido!" });
    fetchSchedules();
  };

  const isEditing = editingGroup !== null || isCreating;

  if (isEditing) {
    return (
      <div className="space-y-6">
        <h1 className="text-2xl font-bold">{isCreating ? "Novo Expediente" : "Editar Expediente"}</h1>
        <Card className="bg-card border-border">
          <CardContent className="p-6 space-y-6">
            <div>
              <Label className="text-sm font-semibold italic text-muted-foreground">Nome:</Label>
              <Input
                value={scheduleName}
                onChange={(e) => setScheduleName(e.target.value)}
                placeholder="Expediente Padrão"
                className="mt-1"
              />
            </div>

            {isCreating && (
              <div>
                <Label className="text-sm font-semibold italic text-muted-foreground">Barbeiro:</Label>
                <Select value={selectedBarber} onValueChange={setSelectedBarber}>
                  <SelectTrigger className="mt-1"><SelectValue placeholder="Selecione" /></SelectTrigger>
                  <SelectContent>
                    {barbers.map(b => <SelectItem key={b.id} value={b.id}>{b.name}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
            )}

            <div>
              <Label className="text-sm font-semibold italic text-muted-foreground">Horários:</Label>
              <div className="rounded-lg border border-border overflow-x-auto mt-2">
                <Table>
                  <TableHeader>
                    <TableRow className="border-border bg-muted/50">
                      <TableHead className="font-bold text-xs uppercase">Dia</TableHead>
                      <TableHead className="font-bold text-xs uppercase">Início</TableHead>
                      <TableHead className="font-bold text-xs uppercase">Início Almoço</TableHead>
                      <TableHead className="font-bold text-xs uppercase">Fim Almoço</TableHead>
                      <TableHead className="font-bold text-xs uppercase">Fim</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {days.map((day, i) => (
                      <TableRow key={day.day_of_week} className="border-border">
                        <TableCell className="font-medium text-sm">
                          {DAYS[i]}
                        </TableCell>
                        <TableCell>
                          <Input
                            type="time"
                            value={day.start_time}
                            onChange={(e) => updateDay(i, "start_time", e.target.value)}
                            className="w-24 h-8 text-sm"
                          />
                        </TableCell>
                        <TableCell>
                          <Input
                            type="time"
                            value={day.lunch_start}
                            onChange={(e) => updateDay(i, "lunch_start", e.target.value)}
                            className="w-24 h-8 text-sm"
                          />
                        </TableCell>
                        <TableCell>
                          <Input
                            type="time"
                            value={day.lunch_end}
                            onChange={(e) => updateDay(i, "lunch_end", e.target.value)}
                            className="w-24 h-8 text-sm"
                          />
                        </TableCell>
                        <TableCell>
                          <Input
                            type="time"
                            value={day.end_time}
                            onChange={(e) => updateDay(i, "end_time", e.target.value)}
                            className="w-24 h-8 text-sm"
                          />
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </div>

            <div className="flex gap-3 justify-center pt-2">
              <Button variant="outline" onClick={cancelEdit}>
                <X size={16} className="mr-1" /> Voltar
              </Button>
              <Button onClick={handleSave} className="bg-primary text-primary-foreground hover:bg-primary/90">
                <Save size={16} className="mr-1" /> Salvar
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
        <h1 className="text-2xl font-bold">Expedientes</h1>
        <Button onClick={openCreate} className="bg-primary text-primary-foreground hover:bg-primary/90">
          <Plus size={16} className="mr-1" /> Adicionar
        </Button>
      </div>

      <Card className="bg-card border-border">
        <CardContent className="p-4 space-y-4">
          <div className="rounded-lg border border-border overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow className="border-border">
                  <TableHead>Nome</TableHead>
                  <TableHead>Barbeiro</TableHead>
                  <TableHead className="hidden md:table-cell">Dias</TableHead>
                  <TableHead className="text-right">Ações</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loading ? (
                  <TableRow><TableCell colSpan={4} className="text-center py-8 text-muted-foreground">Carregando...</TableCell></TableRow>
                ) : scheduleGroups.length === 0 ? (
                  <TableRow><TableCell colSpan={4} className="text-center py-8 text-muted-foreground">Nenhum expediente cadastrado.</TableCell></TableRow>
                ) : (
                  scheduleGroups.map((group) => (
                    <TableRow key={group.barber_id} className="border-border">
                      <TableCell className="font-medium">{group.name}</TableCell>
                      <TableCell>{getBarberName(group.barber_id)}</TableCell>
                      <TableCell className="hidden md:table-cell text-sm text-muted-foreground">
                        {group.days.length} dia{group.days.length !== 1 ? "s" : ""}
                      </TableCell>
                      <TableCell className="text-right">
                        <Button size="icon" variant="ghost" onClick={() => openEdit(group)}><Edit2 size={16} /></Button>
                        <Button size="icon" variant="ghost" className="text-destructive" onClick={() => handleDelete(group)}><Trash2 size={16} /></Button>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
          <p className="text-sm text-muted-foreground">Exibindo {scheduleGroups.length} resultado{scheduleGroups.length !== 1 ? "s" : ""}</p>
        </CardContent>
      </Card>
    </div>
  );
};

export default AdminSchedulesPage;
