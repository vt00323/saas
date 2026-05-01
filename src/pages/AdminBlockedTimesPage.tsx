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

type Barber = { id: string; name: string };
type BlockedTime = {
  id: string;
  barber_id: string;
  blocked_date: string;
  end_date: string | null;
  start_time: string | null;
  end_time: string | null;
  all_day: boolean;
  reason: string | null;
  name: string;
};

const AdminBlockedTimesPage = () => {
  const { barbershopId } = useTenant();
  const [barbers, setBarbers] = useState<Barber[]>([]);
  const [blocked, setBlocked] = useState<BlockedTime[]>([]);
  const [loading, setLoading] = useState(true);
  const [mode, setMode] = useState<"list" | "form">("list");
  const [editing, setEditing] = useState<BlockedTime | null>(null);

  const [name, setName] = useState("");
  const [barberId, setBarberId] = useState("");
  const [startDate, setStartDate] = useState("");
  const [startTime, setStartTime] = useState("");
  const [endDate, setEndDate] = useState("");
  const [endTime, setEndTime] = useState("");

  const { toast } = useToast();

  useEffect(() => {
    fetchBarbers();
    fetchBlocked();
  }, []);

  const fetchBarbers = async () => {
    if (!barbershopId) return;
    const { data } = await supabase.from("barbers").select("id, name").eq("is_active", true).eq("barbershop_id", barbershopId).order("name");
    setBarbers(data || []);
  };

  const fetchBlocked = async () => {
    setLoading(true);
    if (!barbershopId) { setLoading(false); return; }
    const { data, error } = await supabase
      .from("blocked_times")
      .select("*")
      .eq("barbershop_id", barbershopId)
      .order("blocked_date", { ascending: false });
    if (error) toast({ title: "Erro", description: error.message, variant: "destructive" });
    setBlocked((data as unknown as BlockedTime[]) || []);
    setLoading(false);
  };

  const getBarberName = (id: string) => barbers.find(b => b.id === id)?.name || "—";

  const openNew = () => {
    setEditing(null);
    setName("");
    setBarberId(barbers[0]?.id || "");
    const now = new Date();
    const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
    setStartDate(today);
    setStartTime("");
    setEndDate(today);
    setEndTime("");
    setMode("form");
  };

  const openEdit = (b: BlockedTime) => {
    setEditing(b);
    setName(b.name || "");
    setBarberId(b.barber_id);
    setStartDate(b.blocked_date);
    setStartTime(b.start_time?.slice(0, 5) || "");
    setEndDate(b.end_date || b.blocked_date);
    setEndTime(b.end_time?.slice(0, 5) || "");
    setMode("form");
  };

  const handleSave = async () => {
    if (!barberId || !startDate || !endDate) {
      toast({ title: "Preencha profissional, data início e data fim", variant: "destructive" });
      return;
    }

    const allDay = !startTime && !endTime;

    const payload: Record<string, unknown> = {
      name: name.trim(),
      barber_id: barberId,
      blocked_date: startDate,
      end_date: endDate,
      all_day: allDay,
      start_time: startTime || null,
      end_time: endTime || null,
      reason: name.trim() || null,
      barbershop_id: barbershopId!,
    };

    if (editing) {
      const { error } = await supabase.from("blocked_times").update(payload as any).eq("id", editing.id);
      if (error) { toast({ title: "Erro", description: error.message, variant: "destructive" }); return; }
      toast({ title: "Bloqueio atualizado!" });
    } else {
      const { error } = await supabase.from("blocked_times").insert(payload as any);
      if (error) { toast({ title: "Erro", description: error.message, variant: "destructive" }); return; }
      toast({ title: "Horário bloqueado!" });
    }
    setMode("list");
    fetchBlocked();
  };

  const handleDelete = async (id: string) => {
    const { error } = await supabase.from("blocked_times").delete().eq("id", id);
    if (error) { toast({ title: "Erro", description: error.message, variant: "destructive" }); return; }
    toast({ title: "Bloqueio removido!" });
    fetchBlocked();
  };

  if (mode === "form") {
    return (
      <div className="space-y-6">
        <Card className="bg-card border-border">
          <CardContent className="p-6 space-y-6">
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-bold">{editing ? "Editar Bloqueio" : "Bloqueio de Horários"}</h2>
              <Button size="icon" variant="ghost" onClick={handleSave}>
                <Save size={20} />
              </Button>
            </div>

            <div className="space-y-4">
              <div>
                <Label className="italic text-muted-foreground">Nome:</Label>
                <Input value={name} onChange={(e) => setName(e.target.value)} className="mt-1" />
              </div>

              <div>
                <Label className="italic text-muted-foreground">Profissionais:</Label>
                <Select value={barberId} onValueChange={setBarberId}>
                  <SelectTrigger className="mt-1">
                    <SelectValue placeholder="Selecione..." />
                  </SelectTrigger>
                  <SelectContent>
                    {barbers.map(b => (
                      <SelectItem key={b.id} value={b.id}>{b.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div>
                <Label className="italic text-muted-foreground">Inicio:</Label>
                <div className="flex flex-col sm:flex-row gap-3 mt-1">
                  <Input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} className="flex-1 min-w-0" />
                  <Input type="time" value={startTime} onChange={(e) => setStartTime(e.target.value)} className="flex-1 min-w-0" />
                </div>
              </div>

              <div>
                <Label className="italic text-muted-foreground">Fim:</Label>
                <div className="flex flex-col sm:flex-row gap-3 mt-1">
                  <Input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} className="flex-1 min-w-0" />
                  <Input type="time" value={endTime} onChange={(e) => setEndTime(e.target.value)} className="flex-1 min-w-0" />
                </div>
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
        <h1 className="text-2xl font-bold">Horários Bloqueados</h1>
        <Button onClick={openNew} className="bg-primary text-primary-foreground hover:bg-primary/90">
          <Plus size={16} className="mr-1" /> Adicionar
        </Button>
      </div>

      <Card className="bg-card border-border">
        <CardContent className="p-4">
          <div className="rounded-lg border border-border overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow className="border-border">
                  <TableHead>Nome</TableHead>
                  <TableHead>Profissional</TableHead>
                  <TableHead>Início</TableHead>
                  <TableHead>Fim</TableHead>
                  <TableHead className="text-right">Ações</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loading ? (
                  <TableRow><TableCell colSpan={5} className="text-center py-8 text-muted-foreground">Carregando...</TableCell></TableRow>
                ) : blocked.length === 0 ? (
                  <TableRow><TableCell colSpan={5} className="text-center py-8 text-muted-foreground">Nenhum horário bloqueado.</TableCell></TableRow>
                ) : (
                  blocked.map((b) => (
                    <TableRow key={b.id} className="border-border">
                      <TableCell className="font-medium">{b.name || "—"}</TableCell>
                      <TableCell>{getBarberName(b.barber_id)}</TableCell>
                      <TableCell className="text-sm">
                        {new Date(b.blocked_date + "T00:00:00").toLocaleDateString("pt-BR")}
                        {b.start_time && ` ${b.start_time.slice(0, 5)}`}
                      </TableCell>
                      <TableCell className="text-sm">
                        {b.end_date
                          ? new Date(b.end_date + "T00:00:00").toLocaleDateString("pt-BR")
                          : new Date(b.blocked_date + "T00:00:00").toLocaleDateString("pt-BR")}
                        {b.end_time && ` ${b.end_time.slice(0, 5)}`}
                      </TableCell>
                      <TableCell className="text-right">
                        <Button size="icon" variant="ghost" onClick={() => openEdit(b)}><Edit2 size={16} /></Button>
                        <Button size="icon" variant="ghost" className="text-destructive" onClick={() => handleDelete(b.id)}><Trash2 size={16} /></Button>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
          <p className="text-sm text-muted-foreground mt-3">Exibindo {blocked.length} resultado{blocked.length !== 1 ? "s" : ""}</p>
        </CardContent>
      </Card>
    </div>
  );
};

export default AdminBlockedTimesPage;
