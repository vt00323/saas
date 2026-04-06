import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useTenant } from "@/contexts/TenantContext";
import { useTenantPlan } from "@/hooks/useTenantPlan";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Users, Scissors, ShoppingBag, CalendarDays, UserCheck,
  ArrowUpRight, Infinity, CheckCircle2, XCircle, AlertTriangle
} from "lucide-react";
import { useNavigate } from "react-router-dom";

type UsageItem = {
  current: number;
  limit: string | null;
  unlimited: boolean;
};

type Features = {
  whatsapp: boolean;
  gallery: boolean;
  reports: boolean;
  recurring_appointments: boolean;
};

type UsageData = {
  barbers: UsageItem;
  services: UsageItem;
  products: UsageItem;
  clients: UsageItem;
  appointments_month: UsageItem;
  features: Features;
};

const RESOURCE_CONFIG = [
  { key: "barbers", label: "Profissionais", icon: Users },
  { key: "services", label: "Serviços", icon: Scissors },
  { key: "products", label: "Produtos", icon: ShoppingBag },
  { key: "clients", label: "Clientes", icon: UserCheck },
  { key: "appointments_month", label: "Agendamentos/mês", icon: CalendarDays },
] as const;

const FEATURE_CONFIG = [
  { key: "whatsapp", label: "WhatsApp" },
  { key: "gallery", label: "Galeria" },
  { key: "reports", label: "Relatórios" },
  { key: "recurring_appointments", label: "Agendamentos Recorrentes" },
] as const;

const PlanUsageDashboard = () => {
  const { barbershopId } = useTenant();
  const { planName, loading: planLoading } = useTenantPlan();
  const [usage, setUsage] = useState<UsageData | null>(null);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  useEffect(() => {
    if (!barbershopId) return;

    const fetchUsage = async () => {
      setLoading(true);
      const { data, error } = await supabase.rpc("get_tenant_usage", {
        _barbershop_id: barbershopId,
      });
      if (!error && data) {
        setUsage(data as unknown as UsageData);
      }
      setLoading(false);
    };

    fetchUsage();
  }, [barbershopId]);

  if (loading || planLoading) {
    return (
      <Card>
        <CardHeader><Skeleton className="h-6 w-48" /></CardHeader>
        <CardContent className="space-y-4">
          {[1, 2, 3].map(i => <Skeleton key={i} className="h-12 w-full" />)}
        </CardContent>
      </Card>
    );
  }

  if (!usage) return null;

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between">
        <CardTitle className="text-lg">
          Uso do Plano {planName && <Badge variant="secondary" className="ml-2">{planName}</Badge>}
        </CardTitle>
        <Button size="sm" variant="outline" className="gap-1" onClick={() => navigate("/admin/assinatura")}>
          <ArrowUpRight size={14} /> Planos
        </Button>
      </CardHeader>
      <CardContent className="space-y-5">
        {/* Resource limits */}
        {RESOURCE_CONFIG.map(({ key, label, icon: Icon }) => {
          const item = usage[key as keyof UsageData] as UsageItem;
          if (!item) return null;

          const limit = item.limit ? Number(item.limit) : null;
          const pct = item.unlimited || !limit ? 0 : Math.min(100, (item.current / limit) * 100);
          const nearLimit = !item.unlimited && limit && pct >= 80;
          const atLimit = !item.unlimited && limit && item.current >= limit;

          return (
            <div key={key} className="space-y-1.5">
              <div className="flex items-center justify-between text-sm">
                <span className="flex items-center gap-2 font-medium">
                  <Icon size={16} className="text-muted-foreground" />
                  {label}
                </span>
                <span className={`text-xs font-mono ${atLimit ? "text-destructive font-bold" : "text-muted-foreground"}`}>
                  {item.current} / {item.unlimited ? <Infinity size={14} className="inline" /> : limit}
                </span>
              </div>
              {!item.unlimited && limit ? (
                <Progress
                  value={pct}
                  className={`h-2 ${atLimit ? "[&>div]:bg-destructive" : nearLimit ? "[&>div]:bg-yellow-500" : ""}`}
                />
              ) : (
                <div className="h-2 rounded-full bg-muted flex items-center justify-center">
                  <span className="text-[10px] text-muted-foreground">Ilimitado</span>
                </div>
              )}
              {atLimit && (
                <p className="text-xs text-destructive flex items-center gap-1">
                  <AlertTriangle size={12} /> Limite atingido
                </p>
              )}
            </div>
          );
        })}

        {/* Feature flags */}
        <div className="pt-3 border-t border-border">
          <p className="text-sm font-medium mb-2">Funcionalidades</p>
          <div className="grid grid-cols-2 gap-2">
            {FEATURE_CONFIG.map(({ key, label }) => {
              const enabled = usage.features?.[key as keyof Features] ?? false;
              return (
                <div key={key} className="flex items-center gap-2 text-sm">
                  {enabled ? (
                    <CheckCircle2 size={14} className="text-green-500" />
                  ) : (
                    <XCircle size={14} className="text-muted-foreground" />
                  )}
                  <span className={enabled ? "" : "text-muted-foreground"}>{label}</span>
                </div>
              );
            })}
          </div>
        </div>
      </CardContent>
    </Card>
  );
};

export default PlanUsageDashboard;
