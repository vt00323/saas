import { ReactNode } from "react";
import { useTenantPlan } from "@/hooks/useTenantPlan";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Lock, ArrowUpRight } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";

type FeatureGateProps = {
  feature: string;
  planName?: string;
  children: ReactNode;
};

const FeatureGate = ({ feature, planName = "Pro", children }: FeatureGateProps) => {
  const { canUseFeature, loading } = useTenantPlan();

  if (loading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  if (!canUseFeature(feature)) {
    return (
      <Card className="border-dashed border-2 border-muted-foreground/20">
        <CardContent className="flex flex-col items-center justify-center py-16 text-center space-y-4">
          <div className="w-16 h-16 rounded-full bg-muted flex items-center justify-center">
            <Lock size={28} className="text-muted-foreground" />
          </div>
          <div className="space-y-2">
            <h3 className="text-xl font-semibold">Disponível no plano {planName}</h3>
            <p className="text-muted-foreground text-sm max-w-md">
              Este recurso não está incluído no seu plano atual. Faça upgrade para desbloquear.
            </p>
          </div>
          <Button className="mt-2 gap-2">
            <ArrowUpRight size={16} />
            Fazer Upgrade
          </Button>
        </CardContent>
      </Card>
    );
  }

  return <>{children}</>;
};

export default FeatureGate;
