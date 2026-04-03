import { useState, useEffect, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useTenant } from "@/contexts/TenantContext";

type PlanLimits = {
  barbers?: number | null;
  services?: number | null;
  whatsapp?: boolean;
  gallery?: boolean;
  products?: boolean;
  reports?: boolean;
  recurring_appointments?: boolean;
  [key: string]: unknown;
};

// Map of pro routes to the feature they require
export const ROUTE_FEATURE_MAP: Record<string, string> = {
  "/admin/notificacoes": "whatsapp",
  "/admin/financeiro": "reports",
  "/admin/contas/pagar": "reports",
  "/admin/contas/receber": "reports",
  "/admin/relatorios/geral": "reports",
  "/admin/relatorios/financeiro": "reports",
  "/admin/agendamentos-recorrentes": "recurring_appointments",
  "/admin/produtos": "products",
  "/admin/galeria": "gallery",
  "/admin/aniversariantes": "reports",
};

export const useTenantPlan = () => {
  const { barbershopId } = useTenant();
  const [limits, setLimits] = useState<PlanLimits>({});
  const [planName, setPlanName] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!barbershopId) {
      setLoading(false);
      return;
    }

    const fetch = async () => {
      setLoading(true);
      const { data: shop } = await supabase
        .from("barbershops")
        .select("plan_id, plans(name, limits)")
        .eq("id", barbershopId)
        .single();

      if (shop?.plans) {
        const plan = shop.plans as any;
        setLimits((plan.limits as PlanLimits) || {});
        setPlanName(plan.name || null);
      } else {
        setLimits({});
        setPlanName(null);
      }
      setLoading(false);
    };

    fetch();
  }, [barbershopId]);

  const canUseFeature = useCallback(
    (feature: string): boolean => {
      if (loading) return true;
      const val = limits[feature];
      if (val === undefined) return true;
      return val === true;
    },
    [limits, loading]
  );

  const isAtLimit = useCallback(
    (resource: string, currentCount: number): boolean => {
      if (loading) return false;
      const max = limits[resource];
      if (typeof max !== "number") return false;
      return currentCount >= max;
    },
    [limits, loading]
  );

  const getLimit = useCallback(
    (resource: string): number | null => {
      const max = limits[resource];
      return typeof max === "number" ? max : null;
    },
    [limits]
  );

  const isRouteAllowed = useCallback(
    (path: string): boolean => {
      const feature = ROUTE_FEATURE_MAP[path];
      if (!feature) return true; // Not a pro route
      return canUseFeature(feature);
    },
    [canUseFeature]
  );

  return { limits, planName, loading, canUseFeature, isAtLimit, getLimit, isRouteAllowed };
};
