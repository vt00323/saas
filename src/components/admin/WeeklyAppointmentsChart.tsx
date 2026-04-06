import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useTenant } from "@/contexts/TenantContext";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { BarChart3 } from "lucide-react";
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer
} from "recharts";
import { format, subDays } from "date-fns";
import { ptBR } from "date-fns/locale";

const WeeklyAppointmentsChart = () => {
  const { barbershopId } = useTenant();

  const { data: chartData, isLoading } = useQuery({
    queryKey: ["admin-weekly-chart", barbershopId],
    enabled: !!barbershopId,
    queryFn: async () => {
      const today = new Date();
      const startDate = format(subDays(today, 6), "yyyy-MM-dd");
      const endDate = format(today, "yyyy-MM-dd");

      const { data } = await supabase
        .from("appointments")
        .select("appointment_date, status")
        .eq("barbershop_id", barbershopId!)
        .gte("appointment_date", startDate)
        .lte("appointment_date", endDate)
        .in("status", ["confirmed", "completed", "pending"]);

      const counts: Record<string, number> = {};
      (data || []).forEach((a) => {
        counts[a.appointment_date] = (counts[a.appointment_date] || 0) + 1;
      });

      const result = [];
      for (let i = 6; i >= 0; i--) {
        const d = subDays(today, i);
        const key = format(d, "yyyy-MM-dd");
        const label = format(d, "EEE", { locale: ptBR });
        result.push({
          name: label.charAt(0).toUpperCase() + label.slice(1),
          agendamentos: counts[key] || 0,
        });
      }
      return result;
    },
  });

  if (isLoading) {
    return <Skeleton className="h-72" />;
  }

  return (
    <Card>
      <CardContent className="p-5">
        <div className="flex items-center gap-2 mb-4">
          <BarChart3 className="h-5 w-5 text-primary" />
          <h3 className="font-semibold">Agendamentos da Semana</h3>
          <span className="text-xs text-muted-foreground ml-auto">Últimos 7 dias</span>
        </div>
        <div className="h-64">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chartData}>
              <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
              <XAxis
                dataKey="name"
                tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 12 }}
              />
              <YAxis
                allowDecimals={false}
                tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 12 }}
              />
              <Tooltip
                contentStyle={{
                  backgroundColor: "hsl(var(--card))",
                  border: "1px solid hsl(var(--border))",
                  borderRadius: 8,
                }}
                formatter={(v: number) => [v, "Agendamentos"]}
              />
              <Bar
                dataKey="agendamentos"
                fill="hsl(var(--primary))"
                radius={[4, 4, 0, 0]}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </CardContent>
    </Card>
  );
};

export default WeeklyAppointmentsChart;
