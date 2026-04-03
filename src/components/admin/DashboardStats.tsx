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
    { label: "Agendamentos Hoje", value: stats?.todayAppointments ?? 0, icon: CalendarDays, color: "bg-blue-500/15 text-blue-600 dark:text-blue-400", iconBg: "bg-blue-500" },
    { label: "Clientes Ativos", value: stats?.totalClients ?? 0, icon: UserCheck, color: "bg-green-500/15 text-green-600 dark:text-green-400", iconBg: "bg-green-500" },
    { label: "Barbeiros", value: stats?.totalBarbers ?? 0, icon: Users, color: "bg-purple-500/15 text-purple-600 dark:text-purple-400", iconBg: "bg-purple-500" },
    { label: "Serviços", value: stats?.totalServices ?? 0, icon: Scissors, color: "bg-orange-500/15 text-orange-600 dark:text-orange-400", iconBg: "bg-orange-500" },
  ];

  if (!stats) {
    return (
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {[1, 2, 3, 4].map((i) => (
          <Skeleton key={i} className="h-20 rounded-xl" />
        ))}
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
      {cards.map((card) => (
        <div key={card.label} className={`rounded-xl p-4 ${card.color} border border-border/50`}>
          <div className="flex items-center gap-3">
            <div className={`p-2.5 rounded-full ${card.iconBg} text-white`}>
              <card.icon size={20} />
            </div>
            <div>
              <p className="text-xs font-medium opacity-80">{card.label}</p>
              <p className="text-2xl font-bold">{card.value}</p>
            </div>
          </div>
        </div>
      ))}
    </div>
  );
};

export default DashboardStats;
