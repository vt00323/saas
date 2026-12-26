import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useTenant } from "@/contexts/TenantContext";
import { Skeleton } from "@/components/ui/skeleton";
import { CalendarDays, Users, Scissors, UserCheck } from "lucide-react";

type Stats = {
  todayAppointments: number;
  totalClients: number;
  totalBarbers: number;
  totalServices: number;
};

const DashboardStats = () => {
  const [stats, setStats] = useState<Stats | null>(null);
  const { barbershopId } = useTenant();

  useEffect(() => {
    if (!barbershopId) return;
    const fetchStats = async () => {
      const today = new Date().toISOString().split("T")[0];

      const [appts, clients, barbers, services] = await Promise.all([
        supabase.from("appointments").select("id", { count: "exact", head: true }).eq("appointment_date", today).eq("barbershop_id", barbershopId),
        supabase.from("user_barbershops").select("id", { count: "exact", head: true }).eq("barbershop_id", barbershopId),
        supabase.from("barbers").select("id", { count: "exact", head: true }).eq("is_active", true).eq("barbershop_id", barbershopId),
        supabase.from("services").select("id", { count: "exact", head: true }).eq("is_active", true).eq("barbershop_id", barbershopId),
      ]);

      setStats({
        todayAppointments: appts.count || 0,
        totalClients: clients.count || 0,
        totalBarbers: barbers.count || 0,
        totalServices: services.count || 0,
      });
    };
    fetchStats();
  }, [barbershopId]);

  const cards = [
    { label: "Agendamentos Hoje", value: stats?.todayAppointments ?? 0, icon: CalendarDays },
    { label: "Clientes Ativos", value: stats?.totalClients ?? 0, icon: UserCheck },
    { label: "Barbeiros", value: stats?.totalBarbers ?? 0, icon: Users },
    { label: "Serviços", value: stats?.totalServices ?? 0, icon: Scissors },
  ];

  if (!stats) {
    return (
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2 md:gap-3">
        {[1, 2, 3, 4].map((i) => (
          <Skeleton key={i} className="h-[74px] md:h-20 rounded-xl" />
        ))}
      </div>
    );
  }

  return (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-2 md:gap-3" role="group" aria-label="Resumo da barbearia">
      {cards.map((card) => (
        <div key={card.label} className="admin-stat min-w-0 rounded-xl p-3 md:p-4 border border-primary/20 bg-primary/10">
          <div className="flex items-center gap-2 md:gap-3">
            <card.icon size={18} className="md:h-5 md:w-5 text-primary shrink-0" />
            <div className="min-w-0">
              <p className="text-[11px] md:text-xs font-medium text-muted-foreground leading-tight">{card.label}</p>
              <p className="text-xl md:text-2xl font-bold text-foreground tracking-tight mt-0.5 tabular-nums">{card.value}</p>
            </div>
          </div>
        </div>
      ))}
    </div>
  );
};

export default DashboardStats;
