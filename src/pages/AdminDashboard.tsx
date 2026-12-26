import { useAuth } from "@/contexts/AuthContext";
import { useTenant } from "@/contexts/TenantContext";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import { LinkIcon, CheckCircle, Lightbulb, Bell } from "lucide-react";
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
    <div className="space-y-4 sm:space-y-6">
      {/* Welcome + Link de Agendamento */}
      <div className="admin-welcome bg-card rounded-xl border border-border p-4 sm:p-5">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3 sm:gap-4">
          <div>
            <h1 className="text-lg sm:text-xl font-bold tracking-tight">
              Bem-vindo{(user?.user_metadata?.full_name || profileName) ? `, ${user?.user_metadata?.full_name || profileName}` : ""}!
            </h1>
            <p className="text-muted-foreground text-xs sm:text-sm mt-1">
              {format(today, "EEEE, d 'de' MMMM 'de' yyyy", { locale: ptBR })}
            </p>
          </div>
          <Button onClick={handleCopy} variant="outline" className="border-primary/20 text-primary bg-primary/5 hover:bg-primary/10 gap-2 shrink-0 h-9 w-full sm:w-auto px-3 text-[11px] sm:text-xs">
            {copied ? <CheckCircle size={15} /> : <LinkIcon size={15} />}
            {copied ? "LINK COPIADO" : "LINK DE AGENDAMENTO"}
          </Button>
        </div>
      </div>

      {/* Stats */}
      <DashboardStats />

      {/* Agenda + Charts + Sidebar Widgets */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 lg:gap-6">
        <div className="lg:col-span-2 space-y-4 sm:space-y-6">
          {/* Agenda */}
          <AgendaSection />

          {/* Weekly Chart */}
          <WeeklyAppointmentsChart />

          {/* Top Services & Barbers */}
          <TopServicesAndBarbers />
        </div>
        <div className="space-y-4 sm:space-y-6">
          {/* Uso do Plano */}
          <PlanUsageDashboard />

          {/* Ações Rápidas */}
          <QuickActions />
        </div>
      </div>

      {/* Guia de Início + Avisos Importantes - full width */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 md:gap-6">
        <div className="bg-card rounded-xl border border-border p-4 sm:p-5">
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

        <div className="bg-card rounded-xl border border-border p-4 sm:p-5">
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
