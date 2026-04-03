import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Shield, Eye, EyeOff, Loader2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";

const OwnerLoginPage = () => {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();
  const { toast } = useToast();

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || !password) return;

    setLoading(true);
    try {
      await supabase.auth.signOut({ scope: "local" });

      const { data, error } = await supabase.auth.signInWithPassword({
        email,
        password,
      });

      if (error) {
        toast({
          title: "Erro de autenticação",
          description: "E-mail ou senha incorretos.",
          variant: "destructive",
        });
        return;
      }

      // Verify profile is active
      const { data: profile } = await supabase
        .from("profiles")
        .select("status")
        .eq("user_id", data.user.id)
        .maybeSingle();

      if (!profile || profile.status !== "active") {
        await supabase.auth.signOut({ scope: "local" });
        toast({
          title: "Acesso bloqueado",
          description: "Conta não está ativa.",
          variant: "destructive",
        });
        return;
      }

      const { data: isOwner, error: roleError } = await supabase.rpc(
        "has_role",
        { _user_id: data.user.id, _role: "owner" }
      );

      if (roleError || !isOwner) {
        await supabase.auth.signOut({ scope: "local" });
        toast({
          title: "Acesso restrito",
          description: "Acesso restrito ao proprietário do sistema.",
          variant: "destructive",
        });
        return;
      }

      navigate("/owner");
    } catch {
      toast({
        title: "Erro",
        description: "Ocorreu um erro inesperado.",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-4">
      <div className="w-full max-w-sm">
        {/* Header */}
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-primary/20 mb-4">
            <Shield className="h-8 w-8 text-primary" />
          </div>
          <h1 className="text-2xl font-bold text-foreground">Admin Supremo</h1>
          <p className="text-sm text-muted-foreground mt-1">
            Painel de controle do proprietário
          </p>
        </div>

        {/* Form */}
        <form
          onSubmit={handleLogin}
          className="bg-card border border-border rounded-xl p-6 space-y-5"
        >
          <div className="space-y-2">
            <Label className="text-muted-foreground">E-mail</Label>
            <Input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="seu@email.com"
              required
              className="bg-secondary border-border text-foreground placeholder:text-muted-foreground focus-visible:ring-primary"
            />
          </div>

          <div className="space-y-2">
            <Label className="text-muted-foreground">Senha</Label>
            <div className="relative">
              <Input
                type={showPassword ? "text" : "password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                required
                className="bg-secondary border-border text-foreground placeholder:text-muted-foreground focus-visible:ring-primary pr-10"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
              >
                {showPassword ? (
                  <EyeOff className="h-4 w-4" />
                ) : (
                  <Eye className="h-4 w-4" />
                )}
              </button>
            </div>
          </div>

          <Button
            type="submit"
            disabled={loading}
            className="w-full bg-primary hover:bg-primary/90 text-primary-foreground"
          >
            {loading ? (
              <Loader2 className="h-4 w-4 animate-spin mr-2" />
            ) : (
              <Shield className="h-4 w-4 mr-2" />
            )}
            Entrar
          </Button>
        </form>

        <p className="text-center text-xs text-muted-foreground/60 mt-6">
          Acesso exclusivo para o proprietário do sistema
        </p>
      </div>
    </div>
  );
};

export default OwnerLoginPage;
