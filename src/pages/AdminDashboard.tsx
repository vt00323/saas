import { useAuth } from "@/contexts/AuthContext";
import { useTenant } from "@/contexts/TenantContext";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import { Link as RouterLink } from "react-router-dom";
import { LinkIcon, Copy, CheckCircle, ChevronRight, CalendarDays, Users, Scissors, UserCheck, AlertTriangle, Lightbulb, Bell } from "lucide-react";
import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import DashboardStats from "@/components/admin/DashboardStats";
import TopServicesAndBarbers from "@/components/admin/TopServicesAndBarbers";
import WeeklyAppointmentsChart from "@/components/admin/WeeklyAppointmentsChart";
import AgendaSection from "@/components/admin/AgendaSection";
import QuickActions from "@/components/admin/QuickActions";
import AdminAlerts from "@/components/admin/AdminAlerts";
import PlanUsageDashboard from "@/components/admin/PlanUsageDashboard";
import { getFullBarbershopUrl } from "@/lib/barbershopUrls";
import { supabase } from "@/integrations/supabase/client";

const AdminDashboard = () => {
  const { user } = useAuth();
  const { slug, barbershopId } = useTenant();
  const { toast } = useToast();
  const today = new Date();
  const [copied, setCopied] = useState(false);
  const [mpConnected, setMpConnected] = useState<boolean | null>(null);
  const [profileName, setProfileName] = useState<string | null>(null);

  useEffect(() => {
    if (!barbershopId) return;
    const checkMp = async () => {
      const { data } = await supabase
        .from("integrations")
        .select("status")
        .eq("barbershop_id", barbershopId)
        .eq("type", "mercado_pago")
        .eq("status", "active")
        .maybeSingle();
      setMpConnected(!!data);
    };
    checkMp();
  }, [barbershopId]);

  useEffect(() => {
    if (!user?.id) return;
    const fetchProfile = async () => {
      const { data } = await supabase
        .from("profiles")
        .select("full_name")
        .eq("user_id", user.id)
        .maybeSingle();
      if (data?.full_name) setProfileName(data.full_name);
    };
    fetchProfile();
  }, [user?.id]);

  const schedulingLink = slug ? getFullBarbershopUrl(slug) : "";

  const handleCopy = () => {
    navigator.clipboard.writeText(schedulingLink);
    setCopied(true);
    toast({ title: "Link copiado!" });
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="space-y-6">
      {/* Welcome + Link de Agendamento */}
      <div className="admin-welcome bg-card rounded-xl border border-border p-5">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div>
            <h1 className="text-xl font-bold tracking-tight">
              Bem-vindo{(user?.user_metadata?.full_name || profileName) ? `, ${user?.user_metadata?.full_name || profileName}` : ""}!
            </h1>
            <p className="text-muted-foreground text-sm mt-1">
              {format(today, "EEEE, d 'de' MMMM 'de' yyyy", { locale: ptBR })}
            </p>
          </div>
          <Button onClick={handleCopy} variant="outline" className="border-primary/20 text-primary bg-primary/5 hover:bg-primary/10 gap-2 shrink-0 text-xs">
            <LinkIcon size={16} />
            LINK DE AGENDAMENTO
          </Button>
        </div>
      </div>

      {/* Stats */}
      <DashboardStats />

      {/* Agenda + Charts + Sidebar Widgets */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          {/* Agenda */}
          <AgendaSection />

          {/* Weekly Chart */}
          <WeeklyAppointmentsChart />

          {/* Top Services & Barbers */}
          <TopServicesAndBarbers />
        </div>
        <div className="space-y-6">
          {/* Link de Agendamento */}
          <div className="bg-card rounded-xl border border-border p-5">
            <div className="flex items-center gap-2 mb-3">
              <LinkIcon size={20} className="text-primary" />
              <h2 className="text-lg font-bold">Seu Link de Agendamento</h2>
            </div>
            <div className="flex items-center gap-2 bg-secondary/50 rounded-lg p-2.5 border border-border/50">
              <p className="text-xs text-muted-foreground truncate flex-1">{schedulingLink}</p>
              <Button size="sm" variant="outline" onClick={handleCopy} className="shrink-0 gap-1.5 text-xs">
                {copied ? <CheckCircle size={14} /> : <Copy size={14} />}
                {copied ? "Copiado" : "Copiar"}
              </Button>
            </div>
            <p className="text-xs text-muted-foreground mt-2">
              Compartilhe este link com seus clientes para que possam agendar serviços diretamente.
            </p>
          </div>

          {/* Uso do Plano */}
          <PlanUsageDashboard />

          {/* Ações Rápidas */}
          <QuickActions />
        </div>
      </div>

      {/* Guia de Início + Avisos Importantes - full width */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="bg-card rounded-xl border border-border p-5">
          <div className="flex items-center gap-2 mb-4">
            <Lightbulb size={20} className="text-primary" />
            <h2 className="text-lg font-bold">Guia de Início</h2>
          </div>
          <div className="space-y-3">
            {[
              "Configure o nome da barbearia e os horários de funcionamento",
              "Escolha o intervalo de tempo entre os agendamentos",
              "Adicione os serviços oferecidos pela barbearia",
              "Insira os dados dos profissionais da equipe",
            ].map((step, i) => (
              <div key={i} className="flex items-start gap-3">
                <span className="flex items-center justify-center w-6 h-6 rounded-full bg-primary/20 text-primary text-xs font-bold shrink-0 mt-0.5">
                  {i + 1}
                </span>
                <p className="text-sm text-muted-foreground">{step}</p>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-card rounded-xl border border-border p-5">
          <div className="flex items-center gap-2 mb-4">
            <Bell size={20} className="text-primary" />
            <h2 className="text-lg font-bold">Avisos Importantes</h2>
          </div>
          <AdminAlerts barbershopId={barbershopId} mpConnected={mpConnected} />
        </div>
      </div>
    </div>
  );
};

export default AdminDashboard;
