import { useState, useEffect } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { useTheme } from "@/contexts/ThemeContext";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { Switch } from "@/components/ui/switch";
import { User, Phone, Calendar, Mail, Shield, Copy, LogOut, Loader2, AlertCircle, Sun, Moon, Bell, BellOff, Palette } from "lucide-react";
import { Badge } from "@/components/ui/badge";

const isValidEmail = (email: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());

const AdminAccountPage = () => {
  const { user, signOut } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const { toast } = useToast();

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [savingEmail, setSavingEmail] = useState(false);
  const [resettingPassword, setResettingPassword] = useState(false);
  const [emailPending, setEmailPending] = useState(false);

  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [birthDate, setBirthDate] = useState("");
  const [email, setEmail] = useState("");

  // Notification preferences (stored in localStorage per user)
  const [pushEnabled, setPushEnabled] = useState(() => {
    return localStorage.getItem("oppsevo-push-enabled") !== "false";
  });
  const [emailNotifs, setEmailNotifs] = useState(() => {
    return localStorage.getItem("oppsevo-email-notifs") !== "false";
  });
  const [soundEnabled, setSoundEnabled] = useState(() => {
    return localStorage.getItem("oppsevo-sound-enabled") !== "false";
  });

  useEffect(() => {
    if (!user) return;
    setEmail(user.email || "");

    const fetchProfile = async () => {
      const { data, error } = await supabase
        .from("profiles")
        .select("full_name, phone, birth_date")
        .eq("user_id", user.id)
        .single();

      if (!error && data) {
        setFullName(data.full_name || "");
        setPhone(data.phone || "");
        setBirthDate(data.birth_date || "");
      }
      setLoading(false);
    };

    fetchProfile();
  }, [user]);

  const handleSaveProfile = async () => {
    if (!user) return;
    setSaving(true);
    const { error } = await supabase
      .from("profiles")
      .update({ full_name: fullName, phone, birth_date: birthDate || null })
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

  const copyUserId = () => {
    if (!user) return;
    navigator.clipboard.writeText(user.id);
    toast({ title: "ID copiado!" });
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
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">Minha Conta</h1>

      {/* Dados Pessoais */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-lg">
            <User className="h-5 w-5" /> Dados Pessoais
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center gap-4 mb-2">
            <div className="h-16 w-16 rounded-full bg-muted flex items-center justify-center">
              <User className="h-8 w-8 text-muted-foreground" />
            </div>
            <div>
              <p className="font-medium">{fullName || "Sem nome"}</p>
              <p className="text-sm text-muted-foreground">{user?.email}</p>
            </div>
          </div>
          <Separator />
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="fullName">Nome completo</Label>
              <Input id="fullName" value={fullName} onChange={(e) => setFullName(e.target.value)} placeholder="Seu nome" />
            </div>
            <div className="space-y-2">
              <Label htmlFor="phone" className="flex items-center gap-1"><Phone className="h-3.5 w-3.5" /> Telefone / WhatsApp</Label>
              <Input id="phone" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="(00) 00000-0000" />
            </div>
            <div className="space-y-2">
              <Label htmlFor="birthDate" className="flex items-center gap-1"><Calendar className="h-3.5 w-3.5" /> Data de nascimento</Label>
              <Input id="birthDate" type="date" value={birthDate} onChange={(e) => setBirthDate(e.target.value)} className="min-h-[40px] max-h-[40px] appearance-none" />
            </div>
          </div>
          <Button onClick={handleSaveProfile} disabled={saving}>
            {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Salvar dados
          </Button>
        </CardContent>
      </Card>

      {/* Conta */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-lg">
            <Mail className="h-5 w-5" /> Conta
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="email">E-mail</Label>
            <div className="flex gap-2">
              <Input id="email" type="email" value={email} onChange={(e) => { setEmail(e.target.value); setEmailPending(false); }} />
              <Button variant="outline" onClick={handleUpdateEmail} disabled={savingEmail || email.trim() === user?.email || !isValidEmail(email)}>
                {savingEmail && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Alterar
              </Button>
            </div>
            {email.trim() && email.trim() !== user?.email && !isValidEmail(email) && (
              <p className="text-xs text-destructive flex items-center gap-1"><AlertCircle className="h-3 w-3" /> Formato de e-mail inválido.</p>
            )}
            {emailPending ? (
              <Badge variant="outline" className="border-yellow-500 text-yellow-600 bg-yellow-50 dark:bg-yellow-950 dark:text-yellow-400 w-fit">
                Confirmação pendente — verifique seu e-mail
              </Badge>
            ) : (
              <p className="text-xs text-muted-foreground">Um e-mail de confirmação será enviado para o novo endereço.</p>
            )}
          </div>
          <Separator />
          <div className="space-y-2">
            <Label>ID do usuário</Label>
            <div className="flex gap-2">
              <Input value={user?.id || ""} readOnly className="font-mono text-xs" />
              <Button variant="outline" size="icon" onClick={copyUserId}>
                <Copy className="h-4 w-4" />
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Preferências */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-lg">
            <Palette className="h-5 w-5" /> Preferências
          </CardTitle>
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
          <Separator />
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

      {/* Segurança */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-lg">
            <Shield className="h-5 w-5" /> Segurança
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-wrap gap-3">
            <Button variant="outline" onClick={handleResetPassword} disabled={resettingPassword}>
              {resettingPassword && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Alterar senha
            </Button>
            <Button variant="destructive" onClick={signOut}>
              <LogOut className="mr-2 h-4 w-4" /> Sair
            </Button>
          </div>
        </CardContent>
      </Card>

    </div>
  );
};

export default AdminAccountPage;
