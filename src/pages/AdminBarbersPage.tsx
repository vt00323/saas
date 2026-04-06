import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { usePushSubscription } from "@/hooks/usePushSubscription";
import { useTenantPlan } from "@/hooks/useTenantPlan";
import { useTenant } from "@/contexts/TenantContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Trash2, Plus, Edit2, Users, Bell, BellOff, Lock, ArrowUpRight, Smartphone } from "lucide-react";
import BarberAvailabilityControl from "@/components/admin/BarberAvailabilityControl";

type Barber = { id: string; name: string; bio: string | null; photo_url: string | null; is_active: boolean; phone: string | null; receive_whatsapp_notification: boolean; is_available: boolean; unavailable_until: string | null; unavailable_message: string | null };

const AdminBarbersPage = () => {
  const { toast } = useToast();
  const { subscribe, subscribing } = usePushSubscription();
  const { isAtLimit, getLimit } = useTenantPlan();
  const { barbershopId } = useTenant();
  const [barbers, setBarbers] = useState<Barber[]>([]);
  const [limitDialogOpen, setLimitDialogOpen] = useState(false);
  const [name, setName] = useState("");
  const [bio, setBio] = useState("");
  const [phone, setPhone] = useState("");
  const [receiveNotification, setReceiveNotification] = useState(false);
  const [editing, setEditing] = useState<string | null>(null);

  useEffect(() => { fetchBarbers(); }, []);

  const fetchBarbers = async () => {
    if (!barbershopId) return;
    const { data } = await supabase.from("barbers").select("*").eq("barbershop_id", barbershopId).order("name");
    if (data) setBarbers(data as Barber[]);
  };

  const handleSave = async () => {
    if (!name.trim()) return;
    if (!editing && isAtLimit("barbers", barbers.length)) {
      setLimitDialogOpen(true);
      return;
    }
    const payload = { name, bio: bio || null, phone: phone || null, receive_whatsapp_notification: receiveNotification, barbershop_id: barbershopId! };
    if (editing) {
      const { error } = await supabase.from("barbers").update(payload).eq("id", editing);
      if (error) { toast({ title: "Erro", description: error.message, variant: "destructive" }); return; }
      toast({ title: "Barbeiro atualizado!" });
    } else {
      const { error } = await supabase.from("barbers").insert(payload);
      if (error) { toast({ title: "Erro", description: error.message, variant: "destructive" }); return; }
      toast({ title: "Barbeiro adicionado!" });
    }
    resetForm();
    fetchBarbers();
  };

  const resetForm = () => {
    setName(""); setBio(""); setPhone(""); setReceiveNotification(false); setEditing(null);
  };

  const handleEdit = (b: Barber) => {
    setName(b.name);
    setBio(b.bio || "");
    setPhone(b.phone || "");
    setReceiveNotification(b.receive_whatsapp_notification);
    setEditing(b.id);
  };

  const handleDelete = async (id: string) => {
    await supabase.from("barbers").delete().eq("id", id);
    toast({ title: "Barbeiro removido" });
    fetchBarbers();
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-2">
        <Users size={24} className="text-primary" />
        <h1 className="text-2xl font-bold">Barbeiros</h1>
      </div>

      <Card className="bg-card border-border">
        <CardHeader><CardTitle>{editing ? "Editar Barbeiro" : "Novo Barbeiro"}</CardTitle></CardHeader>
        <CardContent className="space-y-3">
          <div>
            <Label>Nome</Label>
            <Input value={name} onChange={e => setName(e.target.value)} placeholder="Nome do barbeiro" className="mt-1" />
          </div>
          <div>
            <Label>Bio</Label>
            <Input value={bio} onChange={e => setBio(e.target.value)} placeholder="Especialidade..." className="mt-1" />
          </div>
          <div>
            <Label>Telefone (WhatsApp)</Label>
            <Input value={phone} onChange={e => setPhone(e.target.value)} placeholder="5511999999999" className="mt-1" />
          </div>
          <div className="flex items-center gap-3">
            <Switch checked={receiveNotification} onCheckedChange={setReceiveNotification} />
            <Label>Receber notificações WhatsApp de novos agendamentos</Label>
          </div>
          <div className="flex gap-2">
            <Button onClick={handleSave} className="bg-gradient-gold text-primary-foreground hover:opacity-90">
              <Plus size={16} className="mr-1" /> {editing ? "Salvar" : "Adicionar"}
            </Button>
            {editing && (
              <Button variant="outline" onClick={resetForm}>Cancelar</Button>
            )}
          </div>
        </CardContent>
      </Card>

      <div className="grid gap-3">
        {barbers.map(b => (
          <Card key={b.id} className="bg-card border-border">
            <CardContent className="py-4 space-y-3">
              <div>
                <p className="font-semibold">{b.name}</p>
                {b.bio && <p className="text-sm text-muted-foreground">{b.bio}</p>}
                <p className="text-xs text-muted-foreground">
                  <Smartphone size={12} className="inline mr-1" />{b.phone || "Sem telefone"} · {b.receive_whatsapp_notification ? <><Bell size={12} className="inline mx-1" />Notificações ativas</> : <><BellOff size={12} className="inline mx-1" />Notificações desativadas</>}
                </p>
              </div>

              {/* Availability Control */}
              <BarberAvailabilityControl
                barberId={b.id}
                barberName={b.name}
                isAvailable={b.is_available}
                unavailableUntil={b.unavailable_until}
                unavailableMessage={b.unavailable_message}
                onUpdate={fetchBarbers}
              />

              <div className="flex gap-2 flex-wrap">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => subscribe(b.id, barbershopId || undefined)}
                  disabled={subscribing}
                  title="Ativar notificações push neste dispositivo para este profissional"
                >
                  <Bell size={14} className="mr-1" />
                  Push
                </Button>
                <Button size="icon" variant="ghost" onClick={() => handleEdit(b)}><Edit2 size={16} /></Button>
                <Button size="icon" variant="ghost" className="text-destructive" onClick={() => handleDelete(b.id)}><Trash2 size={16} /></Button>
              </div>
            </CardContent>
          </Card>
        ))}
        {barbers.length === 0 && <p className="text-muted-foreground text-center py-8">Nenhum barbeiro cadastrado.</p>}
      </div>

      <Dialog open={limitDialogOpen} onOpenChange={setLimitDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Lock size={20} /> Limite Atingido
            </DialogTitle>
          </DialogHeader>
          <div className="text-center space-y-4 py-4">
            <p className="text-muted-foreground">
              Você atingiu o limite de <strong>{getLimit("barbers")}</strong> profissionais do seu plano atual.
            </p>
            <Button className="gap-2" onClick={() => setLimitDialogOpen(false)}>
              <ArrowUpRight size={16} /> Fazer Upgrade
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default AdminBarbersPage;
