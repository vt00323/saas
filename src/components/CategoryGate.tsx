import { ReactNode } from "react";
import { useCategoryAccess } from "@/hooks/useCategoryAccess";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Lock, ArrowUpRight } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";

type CategoryGateProps = {
  category: string;
  children: ReactNode;
};

const CategoryGate = ({ category, children }: CategoryGateProps) => {
  const { hasAccess, loading } = useCategoryAccess();

  if (loading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  if (!hasAccess(category)) {
    return (
      <Card className="border-dashed border-2 border-muted-foreground/20">
        <CardContent className="flex flex-col items-center justify-center py-16 text-center space-y-4">
          <div className="w-16 h-16 rounded-full bg-muted flex items-center justify-center">
            <Lock size={28} className="text-muted-foreground" />
          </div>
          <div className="space-y-2">
            <h3 className="text-xl font-semibold">Essa funcionalidade não está disponível no seu plano.</h3>
            <p className="text-muted-foreground text-sm max-w-md">
              Faça upgrade para desbloquear este recurso e aproveite ao máximo o sistema.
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

export default CategoryGate;
