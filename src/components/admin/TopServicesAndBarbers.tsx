import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useTenant } from "@/contexts/TenantContext";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Scissors, Users, Trophy, Medal } from "lucide-react";
import { startOfMonth, format } from "date-fns";

const TopServicesAndBarbers = () => {
  const { barbershopId } = useTenant();
  const monthStart = format(startOfMonth(new Date()), "yyyy-MM-dd");

  const { data: appointments, isLoading } = useQuery({
    queryKey: ["admin-top-stats", barbershopId, monthStart],
    enabled: !!barbershopId,
    queryFn: async () => {
      const { data } = await supabase
        .from("appointments")
        .select("service_id, barber_id, services(name), barbers(name)")
        .eq("barbershop_id", barbershopId!)
        .gte("appointment_date", monthStart)
        .in("status", ["confirmed", "completed", "pending"]);
      return data || [];
    },
  });

  if (isLoading) {
    return (
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <Skeleton className="h-64" />
        <Skeleton className="h-64" />
      </div>
    );
  }

  const appts = appointments || [];

  // Top services
  const serviceCounts: Record<string, { name: string; count: number }> = {};
  appts.forEach((a: any) => {
    const name = (a.services as any)?.name || "Desconhecido";
    if (!serviceCounts[a.service_id]) serviceCounts[a.service_id] = { name, count: 0 };
    serviceCounts[a.service_id].count++;
  });
  const topServices = Object.values(serviceCounts)
    .sort((a, b) => b.count - a.count)
    .slice(0, 5);

  // Top barbers
  const barberCounts: Record<string, { name: string; count: number }> = {};
  appts.forEach((a: any) => {
    const name = (a.barbers as any)?.name || "Desconhecido";
    if (!barberCounts[a.barber_id]) barberCounts[a.barber_id] = { name, count: 0 };
    barberCounts[a.barber_id].count++;
  });
  const topBarbers = Object.values(barberCounts)
    .sort((a, b) => b.count - a.count)
    .slice(0, 5);

  const medalColors = ["text-yellow-500", "text-muted-foreground", "text-orange-400"];

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
      {/* Top Services */}
      <Card>
        <CardContent className="p-5">
          <div className="flex items-center gap-2 mb-4">
            <Scissors className="h-5 w-5 text-primary" />
            <h3 className="font-semibold">Serviços Mais Vendidos</h3>
            <span className="text-xs text-muted-foreground ml-auto">Este mês</span>
          </div>
          {topServices.length === 0 ? (
            <p className="text-sm text-muted-foreground">Nenhum agendamento este mês.</p>
          ) : (
            <div className="space-y-3">
              {topServices.map((s, i) => (
                <div key={i} className="flex items-center gap-3">
                  <span className="text-lg w-6 text-center flex items-center justify-center">
                    {i < 3 ? <Medal className={`h-5 w-5 ${medalColors[i]}`} /> : <span className="text-sm font-bold text-muted-foreground">{i + 1}º</span>}
                  </span>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium truncate">{s.name}</p>
                  </div>
                  <span className="text-sm font-bold text-primary">{s.count}</span>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Top Barbers */}
      <Card>
        <CardContent className="p-5">
          <div className="flex items-center gap-2 mb-4">
            <Trophy className="h-5 w-5 text-primary" />
            <h3 className="font-semibold">Barbeiros Mais Produtivos</h3>
            <span className="text-xs text-muted-foreground ml-auto">Este mês</span>
          </div>
          {topBarbers.length === 0 ? (
            <p className="text-sm text-muted-foreground">Nenhum agendamento este mês.</p>
          ) : (
            <div className="space-y-3">
              {topBarbers.map((b, i) => (
                <div key={i} className="flex items-center gap-3">
                  <span className="text-lg w-6 text-center flex items-center justify-center">
                    {i < 3 ? <Medal className={`h-5 w-5 ${medalColors[i]}`} /> : <span className="text-sm font-bold text-muted-foreground">{i + 1}º</span>}
                  </span>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium truncate">{b.name}</p>
                  </div>
                  <span className="text-sm font-bold text-primary">{b.count} atend.</span>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
};

export default TopServicesAndBarbers;
