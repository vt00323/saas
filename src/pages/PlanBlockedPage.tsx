import { useEffect } from "react";
import { Lock, ArrowUpCircle, AlertTriangle, CreditCard, MessageCircle, Clock } from "lucide-react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { useTenant } from "@/contexts/TenantContext";

const BLOCKED_STATUSES = ["blocked", "canceled", "pending_approval"];

const PlanBlockedPage = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { tenantStatus } = useTenant();

  const reason = searchParams.get("reason");
  const isPendingApproval = reason === "pending_approval" || tenantStatus === "pending_approval";
  const isBilling = reason === "billing" || tenantStatus === "blocked" || tenantStatus === "canceled";

  // Auto-redirect when tenant is unblocked (status changes to non-blocked)
  useEffect(() => {
    if (tenantStatus && !BLOCKED_STATUSES.includes(tenantStatus)) {
      navigate("/admin", { replace: true });
    }
  }, [tenantStatus, navigate]);

  if (isPendingApproval) {
    return (
      <div className="flex min-h-[70vh] items-center justify-center px-4">
        <div className="w-full max-w-md text-center space-y-6">
          <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-primary/10">
            <Clock className="h-10 w-10 text-primary" />
          </div>

          <h1 className="text-2xl font-bold text-foreground">
            Aguardando Aprovação
          </h1>

          <p className="text-muted-foreground leading-relaxed">
            Sua barbearia foi criada com sucesso, mas precisa ser aprovada pelo suporte antes de liberar o acesso ao painel administrativo.
            <br />
            Entre em contato para agilizar a ativação.
          </p>

          <div className="flex flex-col gap-3 pt-2">
            <Button
              size="lg"
              className="w-full gap-2"
              onClick={() => window.open("https://wa.me/5500000000000?text=Olá, criei minha barbearia e gostaria de solicitar a ativação.", "_blank")}
            >
              <MessageCircle className="h-5 w-5" />
              Entrar em Contato com Suporte
            </Button>

            <Button
              variant="ghost"
              className="w-full text-muted-foreground"
              onClick={() => navigate("/selecionar-barbearia")}
            >
              Voltar
            </Button>
          </div>
        </div>
      </div>
    );
  }

  if (isBilling) {
    return (
      <div className="flex min-h-[70vh] items-center justify-center px-4">
        <div className="w-full max-w-md text-center space-y-6">
          <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-destructive/10">
            <AlertTriangle className="h-10 w-10 text-destructive" />
          </div>

          <h1 className="text-2xl font-bold text-foreground">
            Assinatura em atraso
          </h1>

          <p className="text-muted-foreground leading-relaxed">
            Seu acesso foi temporariamente suspenso por pendência financeira.
            <br />
            Regularize sua situação para continuar usando o sistema.
          </p>

          <div className="flex flex-col gap-3 pt-2">
            <Button
              size="lg"
              className="w-full gap-2"
              onClick={() => window.open("https://wa.me/5500000000000?text=Olá, preciso regularizar minha assinatura.", "_blank")}
            >
              <CreditCard className="h-5 w-5" />
              Pagar Agora
            </Button>

            <Button
              variant="outline"
              className="w-full gap-2"
              onClick={() => window.open("https://wa.me/5500000000000?text=Olá, preciso de ajuda com minha assinatura.", "_blank")}
            >
              <MessageCircle className="h-5 w-5" />
              Entrar em Contato
            </Button>
          </div>
        </div>
      </div>
    );
  }

  // Feature gating (plano não inclui recurso)
  return (
    <div className="flex min-h-[70vh] items-center justify-center px-4">
      <div className="w-full max-w-md text-center space-y-6">
        <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-primary/10">
          <Lock className="h-10 w-10 text-primary" />
        </div>

        <h1 className="text-2xl font-bold text-foreground">
          Funcionalidade não disponível
        </h1>

        <p className="text-muted-foreground leading-relaxed">
          Seu plano atual não inclui acesso a este recurso.
          <br />
          Faça upgrade para o <span className="font-semibold text-primary">Plano Completo</span> para desbloquear todas as funcionalidades.
        </p>

        <div className="flex flex-col gap-3 pt-2">
          <Button
            size="lg"
            className="w-full gap-2"
            onClick={() => window.open("https://wa.me/5500000000000?text=Olá, gostaria de fazer upgrade do meu plano!", "_blank")}
          >
            <ArrowUpCircle className="h-5 w-5" />
            Fazer Upgrade
          </Button>

          <Button
            variant="ghost"
            className="w-full text-muted-foreground"
            onClick={() => navigate("/admin")}
          >
            Voltar
          </Button>
        </div>
      </div>
    </div>
  );
};

export default PlanBlockedPage;
