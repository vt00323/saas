import { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { Shield, MessageCircle, LogOut } from "lucide-react";
import { Button } from "@/components/ui/button";

const SUPPORT_WHATSAPP = "5500000000000";

/**
 * Wraps any authenticated route. If the user is logged in but their profile
 * is NOT "active", they see a blocked screen with a support link instead of
 * the page content.  The AuthContext already force-signs-out inactive users
 * after ~30 s, but this component gives immediate visual feedback.
 */
const RequireApproval = ({ children }: { children: React.ReactNode }) => {
  const { user, loading, isApproved, signOut } = useAuth();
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
    return (
      <div className="min-h-screen bg-background flex items-center justify-center px-6">
        <div className="w-full max-w-sm text-center space-y-6">
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-destructive/15 mx-auto">
            <Shield className="h-8 w-8 text-destructive" />
          </div>

          <div>
            <h1 className="text-2xl font-bold text-foreground">Acesso bloqueado</h1>
            <p className="text-sm text-muted-foreground mt-2">
              Sua conta ainda não foi aprovada pelo administrador do sistema
              ou foi desativada. Aguarde a liberação do acesso.
            </p>
          </div>

          <div className="space-y-3">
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

            <Button
              variant="ghost"
              className="w-full gap-2 text-muted-foreground"
              onClick={() =>
                window.open(
                  `https://wa.me/${SUPPORT_WHATSAPP}?text=${encodeURIComponent(
                    "Olá, minha conta foi bloqueada e preciso de suporte para liberação."
                  )}`,
                  "_blank"
                )
              }
            >
              <MessageCircle className="h-4 w-4" />
              Falar com Suporte (opcional)
            </Button>
          </div>

          <p className="text-xs text-muted-foreground/60">
            Acesso liberado apenas com aprovação do proprietário
          </p>
        </div>
      </div>
    );
  }

  return <>{children}</>;
};

export default RequireApproval;
