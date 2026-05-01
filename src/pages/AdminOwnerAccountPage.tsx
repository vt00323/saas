import { useState, useEffect } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { useTheme } from "@/contexts/ThemeContext";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { Switch } from "@/components/ui/switch";
import { User, Phone, Mail, Shield, Copy, LogOut, Loader2, AlertCircle, Building, CheckCircle, Sun, Moon, Bell, BellOff, Palette } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { useTenant } from "@/contexts/TenantContext";

const isValidEmail = (email: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());

const AdminOwnerAccountPage = () => {
  const { user, signOut } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const { barbershopId, slug } = useTenant();
  const { toast } = useToast();

  const [pushEnabled, setPushEnabled] = useState(() => localStorage.getItem("oppsevo-push-enabled") !== "false");
  const [emailNotifs, setEmailNotifs] = useState(() => localStorage.getItem("oppsevo-email-notifs") !== "false");
  const [soundEnabled, setSoundEnabled] = useState(() => localStorage.getItem("oppsevo-sound-enabled") !== "false");

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [savingEmail, setSavingEmail] = useState(false);
  const [resettingPassword, setResettingPassword] = useState(false);
  const [emailPending, setEmailPending] = useState(false);

  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [barbershopName, setBarbershopName] = useState("");
  const [planName, setPlanName] = useState("");

  useEffect(() => {
    if (!user) return;
    setEmail(user.email || "");

    const fetchData = async () => {
      // Profile
      const { data: profile } = await supabase
        .from("profiles")
        .select("full_name, phone")
        .eq("user_id", user.id)
        .maybeSingle();

      if (profile) {
        setFullName(profile.full_name || "");
        setPhone(profile.phone || "");
      }

      // Barbershop & Plan
      if (barbershopId) {
        const { data: shop } = await supabase
          .from("barbershops")
          .select("name, plan_id")
          .eq("id", barbershopId)
          .maybeSingle();
        
        if (shop) {
          setBarbershopName(shop.name);
          if (shop.plan_id) {
            const { data: plan } = await supabase
              .from("plans")
              .select("name")
              .eq("id", shop.plan_id)
              .maybeSingle();
            if (plan) setPlanName(plan.name);
          }
        }
      }
      setLoading(false);
    };

    fetchData();
  }, [user, barbershopId]);

  const handleSaveProfile = async () => {
    if (!user) return;
    setSaving(true);
    const { error } = await supabase
      .from("profiles")
      .update({ full_name: fullName, phone })
      .eq("user_id", user.id);

    toast(error
      ? { title: "Erro ao salvar", description: error.message, variant: "destructive" }
      : { title: "Perfil atualizado com sucesso!" }
    );
    setSaving(false);
  };

  const handleUpdateEmail = async () => {
    const trimmed = email.trim();
    if (!trimmed || !isValidEmail(trimmed)) return;
    setSavingEmail(true);
    const { error } = await supabase.auth.updateUser({ email: trimmed });
    if (error) {
      toast({ title: "Erro ao alterar e-mail", description: error.message, variant: "destructive" });
    } else {
      toast({ title: "E-mail de confirmação enviado", description: "Verifique sua caixa de entrada para confirmar o novo e-mail." });
      setEmailPending(true);
    }
    setSavingEmail(false);
  };

  const handleResetPassword = async () => {
    if (!user?.email) return;
    setResettingPassword(true);
    const { error } = await supabase.auth.resetPasswordForEmail(user.email, {
      redirectTo: `${window.location.origin}/reset-password`,
    });
    toast(error
      ? { title: "Erro", description: error.message, variant: "destructive" }
      : { title: "E-mail enviado", description: "Verifique sua caixa de entrada para redefinir a senha." }
    );
    setResettingPassword(false);
  };

  const togglePush = (val: boolean) => {
    setPushEnabled(val);
    localStorage.setItem("oppsevo-push-enabled", String(val));
    if (val && "Notification" in window && Notification.permission === "default") {
      Notification.requestPermission();
    }
    toast({ title: val ? "Notificações push ativadas" : "Notificações push desativadas" });
  };

  const toggleEmailNotifs = (val: boolean) => {
    setEmailNotifs(val);
    localStorage.setItem("oppsevo-email-notifs", String(val));
    toast({ title: val ? "Notificações por e-mail ativadas" : "Notificações por e-mail desativadas" });
  };

  const toggleSound = (val: boolean) => {
    setSoundEnabled(val);
    localStorage.setItem("oppsevo-sound-enabled", String(val));
    toast({ title: val ? "Sons de notificação ativados" : "Sons de notificação desativados" });
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-3xl mx-auto">
      <div>
        <h1 className="text-2xl font-bold">Configuração da Conta</h1>
        <p className="text-muted-foreground text-sm">Gerencie seus dados pessoais, preferências e informações de acesso.</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="md:col-span-2 space-y-6">
          {/* Dados Pessoais */}
          <Card className="border-border bg-card">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-lg">
                <User className="h-5 w-5 text-primary" /> Dados do Proprietário
              </CardTitle>
              <CardDescription>Informações básicas do seu perfil no sistema.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="fullName">Nome completo</Label>
                  <Input 
                    id="fullName" 
                    value={fullName} 
                    onChange={(e) => setFullName(e.target.value)} 
                    placeholder="Seu nome" 
                    className="bg-background border-border"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="phone" className="flex items-center gap-1">
                    <Phone className="h-3.5 w-3.5" /> Telefone / WhatsApp
                  </Label>
                  <Input 
                    id="phone" 
                    value={phone} 
                    onChange={(e) => setPhone(e.target.value)} 
                    placeholder="(00) 00000-0000" 
                    className="bg-background border-border"
                  />
                </div>
              </div>
              <Button onClick={handleSaveProfile} disabled={saving} className="bg-primary text-primary-foreground hover:bg-primary/90">
                {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Salvar Alterações
              </Button>
            </CardContent>
          </Card>

          {/* Preferências */}
          <Card className="border-border bg-card">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-lg">
                <Palette className="h-5 w-5 text-primary" /> Preferências do Sistema
              </CardTitle>
              <CardDescription>Configure como você interage com a plataforma.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-5">
              {/* Theme */}
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  {theme === "dark" ? <Moon className="h-5 w-5 text-muted-foreground" /> : <Sun className="h-5 w-5 text-amber-500" />}
                  <div>
                    <p className="text-sm font-medium">Tema</p>
                    <p className="text-xs text-muted-foreground">{theme === "dark" ? "Modo escuro ativo" : "Modo claro ativo"}</p>
                  </div>
                </div>
                <Switch
                  checked={theme === "light"}
                  onCheckedChange={toggleTheme}
                />
              </div>
              <Separator className="bg-border" />
              {/* Push Notifications */}
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  {pushEnabled ? <Bell className="h-5 w-5 text-primary" /> : <BellOff className="h-5 w-5 text-muted-foreground" />}
                  <div>
                    <p className="text-sm font-medium">Notificações Push</p>
                    <p className="text-xs text-muted-foreground">Receba alertas em tempo real no navegador</p>
                  </div>
                </div>
                <Switch checked={pushEnabled} onCheckedChange={togglePush} />
              </div>
              {/* Email Notifications */}
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <Mail className="h-5 w-5 text-muted-foreground" />
                  <div>
                    <p className="text-sm font-medium">Notificações por E-mail</p>
                    <p className="text-xs text-muted-foreground">Resumos e alertas importantes por e-mail</p>
                  </div>
                </div>
                <Switch checked={emailNotifs} onCheckedChange={toggleEmailNotifs} />
              </div>
              {/* Sound */}
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <Bell className="h-5 w-5 text-muted-foreground" />
                  <div>
                    <p className="text-sm font-medium">Sons</p>
                    <p className="text-xs text-muted-foreground">Som ao receber notificação</p>
                  </div>
                </div>
                <Switch checked={soundEnabled} onCheckedChange={toggleSound} />
              </div>
            </CardContent>
          </Card>

          {/* Segurança e Acesso */}
          <Card className="border-border bg-card">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-lg">
                <Shield className="h-5 w-5 text-primary" /> Segurança e Acesso
              </CardTitle>
              <CardDescription>Gerencie seu e-mail e senha de acesso.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="email">E-mail de Acesso</Label>
                <div className="flex gap-2">
                  <Input 
                    id="email" 
                    type="email" 
                    value={email} 
                    onChange={(e) => { setEmail(e.target.value); setEmailPending(false); }} 
                    className="bg-background border-border flex-1"
                  />
                  <Button variant="outline" onClick={handleUpdateEmail} disabled={savingEmail || email.trim() === user?.email || !isValidEmail(email)}>
                    {savingEmail && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                    Alterar
                  </Button>
                </div>
                {emailPending && (
                  <p className="text-xs text-amber-500 flex items-center gap-1">
                    <AlertCircle className="h-3 w-3" /> Verifique seu e-mail para confirmar a alteração.
                  </p>
                )}
              </div>
              
              <Separator className="bg-border" />
              
              <div className="flex flex-wrap gap-3 pt-2">
                <Button variant="outline" onClick={handleResetPassword} disabled={resettingPassword}>
                  {resettingPassword && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                  Redefinir Senha
                </Button>
                <Button variant="destructive" onClick={signOut}>
                  <LogOut className="mr-2 h-4 w-4" /> Sair do Sistema
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>

        <div className="space-y-6">
          {/* Resumo da Barbeira */}
          <Card className="border-border bg-card">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-lg">
                <Building className="h-5 w-5 text-primary" /> Sua Unidade
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-3">
                <div>
                  <p className="text-xs text-muted-foreground uppercase tracking-wider font-bold">Barbearia</p>
                  <p className="font-medium">{barbershopName || "Não identificado"}</p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground uppercase tracking-wider font-bold">Status do Plano</p>
                  <div className="flex items-center gap-2 mt-1">
                    <Badge className="bg-primary/20 text-primary border-primary/20">
                      {planName || "Plano Ativo"}
                    </Badge>
                    <CheckCircle className="h-4 w-4 text-green-500" />
                  </div>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground uppercase tracking-wider font-bold">Slug / Link</p>
                  <code className="text-[10px] bg-muted px-1 py-0.5 rounded block mt-1 truncate">
                    /{slug}
                  </code>
                </div>
              </div>
              <Separator className="bg-border" />
              <div className="space-y-2">
                <p className="text-xs text-muted-foreground">ID da Unidade:</p>
                <div className="flex gap-2">
                  <Input value={barbershopId || ""} readOnly className="font-mono text-[10px] h-8 bg-muted border-none" />
                  <Button 
                    variant="ghost" 
                    size="icon" 
                    className="h-8 w-8"
                    onClick={() => {
                      navigator.clipboard.writeText(barbershopId || "");
                      toast({ title: "ID Copiado" });
                    }}
                  >
                    <Copy className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
};

export default AdminOwnerAccountPage;
