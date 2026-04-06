import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useTenant } from "@/contexts/TenantContext";
import { Cake, Gift, CalendarDays, Settings, Smartphone } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { useToast } from "@/hooks/use-toast";
import FeatureGate from "@/components/admin/FeatureGate";

type ClientBirthday = {
  user_id: string;
  full_name: string;
  phone: string | null;
  birth_date: string;
  days_until: number;
  age: number;
};

type BarberToggle = {
  id: string;
  name: string;
  ask_birth_date: boolean;
};

const AdminAniversariantesPage = () => {
  const [clients, setClients] = useState<ClientBirthday[]>([]);
  const [filter, setFilter] = useState<"all" | "month" | "week">("all");
  const [barbers, setBarbers] = useState<BarberToggle[]>([]);
  const [showSettings, setShowSettings] = useState(false);
  const { toast } = useToast();
  const { barbershopId } = useTenant();

  useEffect(() => {
    if (!barbershopId) return;

    const fetchClients = async () => {
      // Get user_ids linked to this barbershop
      const { data: links } = await supabase
        .from("user_barbershops")
        .select("user_id")
        .eq("barbershop_id", barbershopId);

      if (!links || links.length === 0) { setClients([]); return; }

      const userIds = links.map(l => l.user_id);
      const { data } = await supabase
        .from("profiles")
        .select("user_id, full_name, phone, birth_date")
        .in("user_id", userIds)
        .not("birth_date", "is", null);

      if (!data) return;

      const today = new Date();
      today.setHours(0, 0, 0, 0);

      const mapped: ClientBirthday[] = data
        .filter(p => p.birth_date)
        .map(p => {
          const bd = new Date(p.birth_date + "T00:00:00");
          const nextBirthday = new Date(today.getFullYear(), bd.getMonth(), bd.getDate());
          if (nextBirthday < today) nextBirthday.setFullYear(today.getFullYear() + 1);
          const diffMs = nextBirthday.getTime() - today.getTime();
          const days_until = Math.round(diffMs / (1000 * 60 * 60 * 24));
          const realAge = nextBirthday.getFullYear() - bd.getFullYear();
          return { user_id: p.user_id, full_name: p.full_name, phone: p.phone, birth_date: p.birth_date!, days_until, age: realAge };
        })
        .sort((a, b) => a.days_until - b.days_until);

      setClients(mapped);
    };

    const fetchBarbers = async () => {
      const { data } = await supabase.from("barbers").select("id, name, ask_birth_date").eq("is_active", true).eq("barbershop_id", barbershopId).order("name");
      if (data) setBarbers(data);
    };

    fetchClients();
    fetchBarbers();
  }, [barbershopId]);

  const toggleBarberBirthDate = async (barberId: string, value: boolean) => {
    setBarbers(prev => prev.map(b => b.id === barberId ? { ...b, ask_birth_date: value } : b));
    const { error } = await supabase.from("barbers").update({ ask_birth_date: value }).eq("id", barberId);
    if (error) {
      toast({ title: "Erro", description: "Não foi possível salvar.", variant: "destructive" });
      setBarbers(prev => prev.map(b => b.id === barberId ? { ...b, ask_birth_date: !value } : b));
    }
  };

  const filtered = clients.filter(c => {
    if (filter === "week") return c.days_until <= 7;
    if (filter === "month") return c.days_until <= 30;
    return true;
  });

  const formatDate = (dateStr: string) => {
    const d = new Date(dateStr + "T00:00:00");
    return d.toLocaleDateString("pt-BR", { day: "2-digit", month: "long" });
  };

  const getDaysLabel = (days: number) => {
    if (days === 0) return "🎂 Hoje!";
    if (days === 1) return "Amanhã";
    return `em ${days} dias`;
  };

  const getDaysColor = (days: number) => {
    if (days === 0) return "bg-primary/20 text-primary";
    if (days <= 7) return "bg-yellow-500/20 text-yellow-700 dark:text-yellow-400";
    if (days <= 30) return "bg-blue-500/20 text-blue-700 dark:text-blue-400";
    return "bg-muted text-muted-foreground";
  };

  return (
    <FeatureGate feature="reports">
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Cake size={24} className="text-primary" />
            <h1 className="text-2xl font-bold">Aniversariantes</h1>
          </div>
          <button
            onClick={() => setShowSettings(!showSettings)}
            className={`flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
              showSettings ? "bg-primary/10 text-primary" : "bg-secondary text-muted-foreground hover:text-foreground"
            }`}
          >
            <Settings size={16} />
            Configurações
          </button>
        </div>

        {showSettings && (
          <Card className="border-border">
            <CardContent className="pt-6 space-y-4">
              <div>
                <h3 className="font-semibold text-sm mb-1">Solicitar data de nascimento</h3>
                <p className="text-xs text-muted-foreground mb-4">
                  Escolha quais profissionais terão o campo de data de nascimento exibido no cadastro e no agendamento sem conta.
                </p>
                <div className="space-y-3">
                  {barbers.map(b => (
                    <div key={b.id} className="flex items-center justify-between py-2 px-3 rounded-lg bg-secondary/50">
                      <span className="text-sm font-medium">{b.name}</span>
                      <Switch checked={b.ask_birth_date} onCheckedChange={(val) => toggleBarberBirthDate(b.id, val)} />
                    </div>
                  ))}
                </div>
              </div>
            </CardContent>
          </Card>
        )}

        <div className="flex gap-2">
          {[
            { key: "all" as const, label: "Todos" },
            { key: "month" as const, label: "Este mês" },
            { key: "week" as const, label: "Esta semana" },
          ].map(f => (
            <button
              key={f.key}
              onClick={() => setFilter(f.key)}
              className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
                filter === f.key ? "bg-primary text-primary-foreground" : "bg-secondary text-muted-foreground hover:text-foreground"
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>

        {filtered.length === 0 ? (
          <div className="text-center py-12">
            <Gift size={48} className="mx-auto text-muted-foreground/40 mb-3" />
            <p className="text-muted-foreground">Nenhum aniversariante encontrado.</p>
            <p className="text-xs text-muted-foreground mt-1">Os clientes precisam cadastrar a data de nascimento no perfil.</p>
          </div>
        ) : (
          <div className="grid gap-3">
            {filtered.map(c => (
              <Card key={c.user_id} className="bg-card border-border">
                <CardContent className="flex items-center justify-between py-4">
                  <div className="flex items-center gap-3">
                    <div className={`w-10 h-10 rounded-full flex items-center justify-center ${c.days_until === 0 ? "bg-primary/20" : "bg-secondary"}`}>
                      <Cake size={18} className={c.days_until === 0 ? "text-primary" : "text-muted-foreground"} />
                    </div>
                    <div>
                      <p className="font-semibold text-sm">{c.full_name}</p>
                      <p className="text-xs text-muted-foreground flex items-center gap-1">
                        <CalendarDays size={12} /> {formatDate(c.birth_date)} · {c.age} anos
                      </p>
                      {c.phone && <p className="text-xs text-muted-foreground flex items-center gap-1"><Smartphone size={12} />{c.phone}</p>}
                    </div>
                  </div>
                  <span className={`text-xs px-3 py-1 rounded-full font-medium whitespace-nowrap ${getDaysColor(c.days_until)}`}>
                    {getDaysLabel(c.days_until)}
                  </span>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>
    </FeatureGate>
  );
};

export default AdminAniversariantesPage;
