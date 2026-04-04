import { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { ShieldBan, ShieldAlert, Clock, MessageCircle, LogOut } from "lucide-react";
import { Button } from "@/components/ui/button";

const SUPPORT_WHATSAPP = "5500000000000";

/**
 * Wraps any authenticated route. If the user is logged in but their profile
 * is NOT "active", they see a context-specific blocked screen:
 * - "disabled" → Conta suspensa (blocked by owner)
 * - "pending" / "pending_approval" → Aguardando aprovação
 */
const RequireApproval = ({ children }: { children: React.ReactNode }) => {
  const { user, loading, isApproved, profileStatus, signOut } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (!loading && !user) {
      navigate("/login", { replace: true });
    }
  }, [user, loading, navigate]);

  if (loading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <p className="text-muted-foreground">Carregando...</p>
      </div>
    );
  }

  if (!user) return null;

  if (!isApproved) {
    const isDisabled = profileStatus === "disabled";

    const icon = isDisabled ? (
      <ShieldBan className="h-8 w-8 text-destructive" />
    ) : (
      <Clock className="h-8 w-8 text-amber-500" />
    );

    const title = isDisabled ? "Conta Suspensa" : "Aguardando Aprovação";

    const description = isDisabled
      ? "Sua conta foi bloqueada pelo administrador do sistema. Você não poderá acessar nenhum recurso até que seu acesso seja restabelecido."
      : "Sua conta ainda não foi aprovada pelo administrador. Aguarde a liberação do acesso para continuar.";

    const supportMessage = isDisabled
      ? "Olá, minha conta foi suspensa e preciso de suporte para reativar meu acesso."
      : "Olá, minha conta ainda está pendente de aprovação. Poderia verificar?";

    return (
      <div className="min-h-screen bg-background flex items-center justify-center px-6">
        <div className="w-full max-w-sm text-center space-y-6">
          <div
            className={`inline-flex items-center justify-center w-16 h-16 rounded-2xl mx-auto ${
              isDisabled ? "bg-destructive/15" : "bg-amber-500/15"
            }`}
          >
            {icon}
          </div>

          <div>
            <h1 className="text-2xl font-bold text-foreground">{title}</h1>
            <p className="text-sm text-muted-foreground mt-2">{description}</p>
          </div>

          {isDisabled && (
            <div className="bg-destructive/10 border border-destructive/30 rounded-xl p-4">
              <div className="flex items-start gap-3">
                <ShieldAlert className="h-5 w-5 text-destructive mt-0.5 shrink-0" />
                <p className="text-xs text-muted-foreground text-left">
                  Se você acredita que isso é um erro, entre em contato com o suporte
                  para que possamos verificar sua situação e liberar seu acesso.
                </p>
              </div>
            </div>
          )}

          <div className="space-y-3">
            <Button
              className="w-full gap-2"
              variant={isDisabled ? "default" : "outline"}
              onClick={() =>
                window.open(
                  `https://wa.me/${SUPPORT_WHATSAPP}?text=${encodeURIComponent(supportMessage)}`,
                  "_blank"
                )
              }
            >
              <MessageCircle className="h-4 w-4" />
              Entrar em Contato com Suporte
            </Button>

            <Button
              variant="outline"
              className="w-full gap-2"
              onClick={async () => {
                await signOut();
                navigate("/login", { replace: true });
              }}
            >
              <LogOut className="h-4 w-4" />
              Sair
            </Button>
          </div>

          <p className="text-xs text-muted-foreground/60">
            {isDisabled
              ? "Acesso restabelecido apenas pelo proprietário do sistema"
              : "Acesso liberado apenas com aprovação do proprietário"}
          </p>
        </div>
      </div>
    );
  }

  return <>{children}</>;
};

export default RequireApproval;
