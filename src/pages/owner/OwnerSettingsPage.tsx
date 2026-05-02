import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Settings, Save, Shield, RefreshCw, Trash2, CreditCard, MessageSquare, Building, Globe, QrCode, CheckCircle, XCircle, Loader2, Bell, Lightbulb, AlertTriangle, User, Phone, Mail, LogOut } from "lucide-react";
import { toast } from "sonner";
import { Separator } from "@/components/ui/separator";
import { useAuth } from "@/contexts/AuthContext";

type Plan = { id: string; name: string; price: number; is_active: boolean };

type FieldDef = {
  key: string;
  label: string;
  description: string;
  type: "text" | "number" | "switch" | "plan_select" | "payment_method_select";
};

const OwnerSettingsPage = () => {
  const navigate = useNavigate();
  const { user, signOut } = useAuth();
  const [settings, setSettings] = useState<Record<string, any>>({});
  const [plans, setPlans] = useState<Plan[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState<string | null>(null);

  // My Account Profile
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [savingProfile, setSavingProfile] = useState(false);
  const [savingEmail, setSavingEmail] = useState(false);
  const [resettingPassword, setResettingPassword] = useState(false);

  // Security
  const [cronSecretConfigured, setCronSecretConfigured] = useState(false);
  const [cronSecretMasked, setCronSecretMasked] = useState("");
  const [securityLoading, setSecurityLoading] = useState(false);

  // SaaS MP Config
  const [saasMpConfigured, setSaasMpConfigured] = useState(false);
  const [saasMpNickname, setSaasMpNickname] = useState("");
  const [saasMpToken, setSaasMpToken] = useState("");
  const [saasMpPublicKey, setSaasMpPublicKey] = useState("");
  const [saasMpHasPublicKey, setSaasMpHasPublicKey] = useState(false);
  const [saasMpLoading, setSaasMpLoading] = useState(false);

  // VAPID Push Config
  const [vapidConfigured, setVapidConfigured] = useState(false);
  const [vapidSource, setVapidSource] = useState("");
  const [vapidPreview, setVapidPreview] = useState("");
  const [vapidSubCount, setVapidSubCount] = useState(0);
  const [vapidLoading, setVapidLoading] = useState(false);

  useEffect(() => {
    const load = async () => {
      const [settingsRes, plansRes] = await Promise.all([
        supabase.from("owner_settings").select("key, value"),
        supabase.from("plans").select("id, name, price, is_active").order("price"),
      ]);
      const map: Record<string, any> = {};
      (settingsRes.data || []).forEach((s: any) => {
        map[s.key] = s.value;
      });
      setSettings(map);
      setPlans((plansRes.data as Plan[]) || []);

      if (user) {
        setEmail(user.email || "");
        const { data: profile } = await supabase
          .from("profiles")
          .select("full_name, phone")
          .eq("user_id", user.id)
          .maybeSingle();
        if (profile) {
          setFullName(profile.full_name || "");
          setPhone(profile.phone || "");
        }
      }

      setLoading(false);

      // Check statuses
      checkCronStatus();
      checkSaasMpStatus();
      checkVapidStatus();
    };
    load();
  }, [user]);

  const handleSaveProfile = async () => {
    if (!user) return;
    setSavingProfile(true);
    const { error } = await supabase
      .from("profiles")
      .update({ full_name: fullName, phone })
      .eq("user_id", user.id);

    if (error) {
      toast.error("Erro ao salvar perfil");
    } else {
      toast.success("Perfil atualizado com sucesso");
    }
    setSavingProfile(false);
  };

  const handleUpdateEmail = async () => {
    if (!email || !user) return;
    setSavingEmail(true);
    const { error } = await supabase.auth.updateUser({ email });
    if (error) {
      toast.error(error.message);
    } else {
      toast.success("E-mail de confirmação enviado!");
    }
    setSavingEmail(false);
  };

  const handleResetPassword = async () => {
    if (!user?.email) return;
    setResettingPassword(true);
    const { error } = await supabase.auth.resetPasswordForEmail(user.email, {
      redirectTo: `${window.location.origin}/reset-password`,
    });
    if (error) {
      toast.error(error.message);
    } else {
      toast.success("E-mail de redefinição enviado!");
    }
    setResettingPassword(false);
  };

  const checkCronStatus = async () => {
    try {
      const { data, error } = await supabase.functions.invoke("owner-cron-secret", {
        body: { action: "status" },
      });
      if (!error && data) {
        setCronSecretConfigured(data.configured);
        setCronSecretMasked(data.masked || "");
      }
    } catch {
      // silent fail - edge function not available
    }
  };

  const saveSetting = async (key: string, value: any) => {
    setSaving(key);
    const { error } = await supabase
      .from("owner_settings")
      .upsert({ key, value, updated_at: new Date().toISOString() } as any, { onConflict: "key" });
    setSaving(null);
    if (error) {
      toast.error("Erro ao salvar configuração");
    } else {
      toast.success(`"${key}" salvo com sucesso`);
    }
  };

  const updateLocal = (key: string, value: any) => {
    setSettings((prev) => ({ ...prev, [key]: value }));
  };

  const generateCronSecret = async () => {
    setSecurityLoading(true);
    try {
      const { data, error } = await supabase.functions.invoke("owner-cron-secret", {
        body: { action: "generate" },
      });
      if (error || !data?.success) {
        toast.error("Erro ao gerar CRON secret");
        return;
      }
      setCronSecretConfigured(true);
      setCronSecretMasked(data.masked);
      // Show the secret ONE TIME for copying
      if (data.secret) {
        navigator.clipboard.writeText(data.secret).then(() => {
          toast.success("CRON Secret gerado e copiado! Configure como variável de ambiente CRON_SECRET.");
        }).catch(() => {
          toast.success(`CRON Secret gerado: ${data.secret}\n\nCopie e configure como variável de ambiente.`, { duration: 30000 });
        });
      }
    } finally {
      setSecurityLoading(false);
    }
  };

  const revokeCronSecret = async () => {
    setSecurityLoading(true);
    try {
      const { data, error } = await supabase.functions.invoke("owner-cron-secret", {
        body: { action: "revoke" },
      });
      if (error || !data?.success) {
        toast.error("Erro ao revogar CRON secret");
        return;
      }
      setCronSecretConfigured(false);
      setCronSecretMasked("");
      toast.success("CRON Secret revogado");
    } finally {
      setSecurityLoading(false);
    }
  };

  const checkSaasMpStatus = async () => {
    try {
      const { data, error } = await supabase.functions.invoke("saas-payment", {
        body: { action: "status" },
      });
      if (!error && data) {
        setSaasMpConfigured(data.configured);
        setSaasMpNickname(data.nickname || "");
        setSaasMpHasPublicKey(data.has_public_key || false);
      }
    } catch { /* silent */ }
  };

  const checkVapidStatus = async () => {
    try {
      const { data, error } = await supabase.functions.invoke("push-notifications", {
        body: { action: "vapid-status" },
      });
      if (!error && data) {
        setVapidConfigured(data.configured);
        setVapidSource(data.source || "");
        setVapidPreview(data.public_key_preview || "");
        setVapidSubCount(data.total_subscriptions || 0);
      }
    } catch { /* silent */ }
  };

  const generateVapidKeys = async () => {
    setVapidLoading(true);
    try {
      const { data, error } = await supabase.functions.invoke("push-notifications", {
        body: { action: "vapid-generate" },
      });
      if (error) throw new Error(error.message);
      if (data?.error) throw new Error(data.error);
      toast.success(data?.message || "Chaves VAPID geradas com sucesso!");
      setVapidConfigured(true);
      setVapidPreview(data?.public_key_preview || "");
      setVapidSubCount(0);
      setVapidSource("database");
    } catch (err: any) {
      toast.error(err.message || "Erro ao gerar chaves VAPID");
    } finally {
      setVapidLoading(false);
    }

  };
  const connectSaasMp = async () => {
    if (!saasMpToken.trim() || saasMpToken.trim().length < 10) {
      toast.error("Insira um Access Token válido do Mercado Pago");
      return;
    }
    setSaasMpLoading(true);
    try {
      const { data, error } = await supabase.functions.invoke("saas-payment", {
        body: { 
          action: "configure", 
          access_token: saasMpToken.trim(),
          public_key: saasMpPublicKey.trim() || undefined,
        },
      });
      if (error) throw new Error(error.message);
      if (data?.error) throw new Error(data.error);
      setSaasMpConfigured(true);
      setSaasMpNickname(data?.mp_user?.nickname || data?.mp_user?.email || "");
      setSaasMpToken("");
      setSaasMpPublicKey("");
      setSaasMpHasPublicKey(!!(saasMpPublicKey.trim()));
      toast.success("Mercado Pago SaaS configurado com sucesso!");
    } catch (err: any) {
      toast.error(err.message || "Erro ao configurar");
    } finally {
      setSaasMpLoading(false);
    }
  };

  const disconnectSaasMp = async () => {
    setSaasMpLoading(true);
    try {
      const { error } = await supabase.functions.invoke("saas-payment", {
        body: { action: "disconnect" },
      });
      if (error) throw error;
      setSaasMpConfigured(false);
      setSaasMpNickname("");
      toast.success("Mercado Pago SaaS desconectado");
    } catch {
      toast.error("Erro ao desconectar");
    } finally {
      setSaasMpLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-96" />
      </div>
    );
  }

  const generalFields: FieldDef[] = [
    { key: "public_brand_name", label: "Nome da Marca", description: "Nome exibido publicamente no SaaS", type: "text" },
    { key: "default_plan_id", label: "Plano Padrão", description: "Plano atribuído automaticamente a novos tenants", type: "plan_select" },
    { key: "trial_days", label: "Dias de Trial", description: "Duração do período de teste gratuito", type: "number" },
    { key: "grace_period_days", label: "Período de Carência (dias)", description: "Dias após vencimento antes de bloquear", type: "number" },
    { key: "support_contact", label: "Contato de Suporte", description: "Email ou telefone para suporte", type: "text" },
    { key: "auto_block_enabled", label: "Bloqueio Automático", description: "Bloquear automaticamente tenants inadimplentes", type: "switch" },
  ];

  const paymentFields: FieldDef[] = [
    { key: "default_payment_method", label: "Método de Pagamento Padrão", description: "Método usado para cobranças automáticas", type: "payment_method_select" },
    { key: "pix_key_master", label: "Chave PIX Master", description: "Chave PIX padrão para cobranças (fallback global)", type: "text" },
    { key: "pix_receiver_name", label: "Nome do Recebedor PIX", description: "Nome que aparece na cobrança PIX", type: "text" },
    { key: "pix_bank", label: "Banco PIX", description: "Banco vinculado à chave PIX master", type: "text" },
    { key: "auto_generate_qr", label: "Gerar QR Code Automático", description: "Gerar QR Code PIX automaticamente nas cobranças", type: "switch" },
    { key: "auto_billing_enabled", label: "Cobrança Automática", description: "Processar cobranças recorrentes automaticamente", type: "switch" },
    { key: "retry_enabled", label: "Retentativas Automáticas", description: "Retentar cobranças falhadas automaticamente", type: "switch" },
    { key: "allow_manual_payments", label: "Pagamentos Manuais", description: "Permitir registro manual de pagamentos pelo owner", type: "switch" },
    { key: "saas_upgrade_fee", label: "Taxa de Upgrade", description: "Valor cobrado extra ao subir de plano", type: "number" },
    { key: "saas_downgrade_fee", label: "Taxa de Downgrade", description: "Valor cobrado para permitir baixar o plano", type: "number" },
  ];

  const homepageFields: FieldDef[] = [
    { key: "free_trial_enabled", label: "Teste Grátis", description: "Permitir período de teste gratuito para novos tenants", type: "switch" },
    { key: "require_payment_before_create", label: "Exigir Pagamento Antes de Criar", description: "Cobrar pagamento antes de permitir a criação da barbearia", type: "switch" },
    { key: "homepage_cta_text", label: "Texto do Botão CTA", description: "Texto do botão principal na homepage (ex: 'Começar Agora')", type: "text" },
  ];

  const communicationFields: FieldDef[] = [
    { key: "billing_contact_whatsapp", label: "WhatsApp de Cobrança", description: "Número para contato de cobrança com tenants", type: "text" },
  ];

  const getStringValue = (key: string): string => {
    const v = settings[key];
    if (v === null || v === undefined) return "";
    return String(v);
  };

  const getNumberValue = (key: string): string => {
    const v = settings[key];
    if (v === null || v === undefined) return "";
    return String(v);
  };

  const renderField = (f: FieldDef) => (
    <div key={f.key} className="flex flex-col sm:flex-row sm:items-center gap-3 py-3 border-b border-border last:border-0">
      <div className="flex-1 min-w-0">
        <Label className="font-medium">{f.label}</Label>
        <p className="text-xs text-muted-foreground mt-0.5">{f.description}</p>
      </div>
      <div className="flex items-center gap-2 sm:w-72">
        {f.type === "text" && (
          <Input
            value={getStringValue(f.key)}
            onChange={(e) => updateLocal(f.key, e.target.value)}
            className="flex-1"
          />
        )}
        {f.type === "number" && (
          <Input
            type="number"
            value={getNumberValue(f.key)}
            onChange={(e) => updateLocal(f.key, e.target.value === "" ? null : Number(e.target.value))}
            className="flex-1"
            min={0}
          />
        )}
        {f.type === "switch" && (
          <Switch
            checked={settings[f.key] === true}
            onCheckedChange={(checked) => {
              updateLocal(f.key, checked);
              saveSetting(f.key, checked);
            }}
          />
        )}
        {f.type === "plan_select" && (
          <Select
            value={getStringValue(f.key) || "none"}
            onValueChange={(v) => {
              const val = v === "none" ? null : v;
              updateLocal(f.key, val);
              saveSetting(f.key, val);
            }}
          >
            <SelectTrigger className="flex-1"><SelectValue placeholder="Nenhum" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="none">Nenhum</SelectItem>
              {plans.filter((p) => p.is_active).map((p) => (
                <SelectItem key={p.id} value={p.id}>{p.name} — R$ {Number(p.price).toFixed(2)}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}
        {f.type === "payment_method_select" && (
          <Select
            value={getStringValue(f.key) || "pix"}
            onValueChange={(v) => {
              updateLocal(f.key, v);
              saveSetting(f.key, v);
            }}
          >
            <SelectTrigger className="flex-1"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="pix">PIX</SelectItem>
              <SelectItem value="mercado_pago">Mercado Pago</SelectItem>
              <SelectItem value="manual">Manual</SelectItem>
            </SelectContent>
          </Select>
        )}
        {(f.type === "text" || f.type === "number") && (
          <Button
            size="sm"
            variant="outline"
            disabled={saving === f.key}
            onClick={() => saveSetting(f.key, settings[f.key])}
          >
            <Save className="h-4 w-4" />
          </Button>
        )}
      </div>
    </div>
  );

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-2">
        <Settings className="h-5 w-5 text-primary" />
        <h1 className="text-2xl font-bold">Configurações SaaS</h1>
      </div>

      <Tabs defaultValue="general" className="w-full">
        <TabsList className="w-full justify-start flex-wrap h-auto gap-1">
          <TabsTrigger value="general" className="gap-1.5">
            <Building className="h-4 w-4" /> Geral
          </TabsTrigger>
          <TabsTrigger value="account" className="gap-1.5">
            <User className="h-4 w-4" /> Minha Conta
          </TabsTrigger>
          <TabsTrigger value="homepage" className="gap-1.5">
            <Globe className="h-4 w-4" /> Homepage
          </TabsTrigger>
          <TabsTrigger value="payments" className="gap-1.5">
            <CreditCard className="h-4 w-4" /> Pagamentos SaaS
          </TabsTrigger>
          <TabsTrigger value="communication" className="gap-1.5">
            <MessageSquare className="h-4 w-4" /> Comunicação
          </TabsTrigger>
          <TabsTrigger value="security" className="gap-1.5">
            <Shield className="h-4 w-4" /> Segurança
          </TabsTrigger>
        </TabsList>

        <TabsContent value="account">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="md:col-span-2 space-y-6">
              {/* Dados Pessoais */}
              <Card>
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
                      <Input id="fullName" value={fullName} onChange={(e) => setFullName(e.target.value)} placeholder="Seu nome" />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="phone" className="flex items-center gap-1">
                        <Phone className="h-3.5 w-3.5" /> Telefone / WhatsApp
                      </Label>
                      <Input id="phone" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="(00) 00000-0000" />
                    </div>
                  </div>
                  <Button onClick={handleSaveProfile} disabled={savingProfile}>
                    {savingProfile && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                    Salvar Alterações
                  </Button>
                </CardContent>
              </Card>

              {/* Segurança e Acesso */}
              <Card>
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
                      <Input id="email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} className="flex-1" />
                      <Button variant="outline" onClick={handleUpdateEmail} disabled={savingEmail || email === user?.email}>
                        {savingEmail && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                        Alterar
                      </Button>
                    </div>
                  </div>
                  
                  <Separator />
                  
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
          </div>
        </TabsContent>

        <TabsContent value="general">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-lg">
                <Building className="h-5 w-5 text-primary" />
                Configurações Gerais
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-1">
              {generalFields.map(renderField)}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="homepage">
          <Card className="mb-4">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-lg">
                <Globe className="h-5 w-5 text-primary" />
                Planos na Homepage
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <p className="text-sm text-muted-foreground">
                Os planos exibidos na homepage são gerenciados na página de Planos SaaS. 
                Adicione, edite ou remova planos, defina preços e recursos — tudo aparece automaticamente na homepage.
              </p>
              <Button variant="outline" onClick={() => navigate("/owner/planos")} className="gap-2">
                <Settings className="h-4 w-4" />
                Gerenciar Planos
              </Button>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-lg">
                <Globe className="h-5 w-5 text-primary" />
                Configurações da Homepage
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-1">
              {homepageFields.map(renderField)}
              <div className="pt-4 border-t border-border">
                <p className="text-xs text-muted-foreground">
                  <Lightbulb size={12} className="inline mr-1" />Essas configurações controlam as opções exibidas na página inicial pública do sistema.
                  As alterações são aplicadas imediatamente.
                </p>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="payments" className="space-y-4">
          {/* SaaS Mercado Pago Config */}
          <Card className="border-primary/20">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-lg">
                <QrCode className="h-5 w-5 text-primary" />
                Mercado Pago — Recebimento SaaS
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <p className="text-sm text-muted-foreground">
                Configure seu Access Token do Mercado Pago para receber pagamentos PIX dos barbeiros que se cadastram no sistema.
                Este token será usado para gerar QR Codes de pagamento na tela de registro.
              </p>

              <div className="flex items-center gap-3">
                <span className="text-sm font-medium">Status:</span>
                {saasMpConfigured ? (
                  <div className="flex items-center gap-2">
                    <Badge className="bg-green-600 hover:bg-green-700 gap-1">
                      <CheckCircle size={12} /> Conectado
                    </Badge>
                    {saasMpNickname && (
                      <span className="text-sm text-muted-foreground">({saasMpNickname})</span>
                    )}
                  </div>
                ) : (
                  <Badge variant="destructive" className="gap-1">
                    <XCircle size={12} /> Não configurado
                  </Badge>
                )}
              </div>

              {!saasMpConfigured ? (
                <div className="space-y-3 pt-2">
                  <div>
                    <Label>Access Token do Mercado Pago *</Label>
                    <Input
                      type="password"
                      value={saasMpToken}
                      onChange={(e) => setSaasMpToken(e.target.value)}
                      placeholder="APP_USR-..."
                      className="mt-1 font-mono"
                    />
                    <p className="text-xs text-muted-foreground mt-1">
                      Encontre em: Mercado Pago → Seu negócio → Configurações → Credenciais → Access Token (Produção)
                    </p>
                  </div>
                  <div>
                    <Label>Public Key do Mercado Pago (para Cartão)</Label>
                    <Input
                      value={saasMpPublicKey}
                      onChange={(e) => setSaasMpPublicKey(e.target.value)}
                      placeholder="APP_USR-xxxxxxxx-xxxx..."
                      className="mt-1 font-mono"
                    />
                    <p className="text-xs text-muted-foreground mt-1">
                      Necessária para aceitar pagamentos com cartão de crédito no cadastro. Encontre nas mesmas Credenciais do MP.
                    </p>
                  </div>
                  <Button onClick={connectSaasMp} disabled={saasMpLoading} className="gap-2">
                    {saasMpLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <QrCode className="h-4 w-4" />}
                    Conectar Mercado Pago
                  </Button>
                </div>
              ) : (
                <div className="space-y-3 pt-2">
                  <div className="flex items-center gap-2">
                    <span className="text-sm">Cartão de Crédito:</span>
                    {saasMpHasPublicKey ? (
                      <Badge className="bg-green-600 hover:bg-green-700 gap-1 text-xs">
                        <CheckCircle size={10} /> Public Key configurada
                      </Badge>
                    ) : (
                      <Badge variant="secondary" className="gap-1 text-xs">
                        <XCircle size={10} /> Public Key não configurada
                      </Badge>
                    )}
                  </div>
                  <div className="flex gap-2">
                    <Button variant="outline" size="sm" onClick={() => { setSaasMpConfigured(false); }} className="gap-1">
                      <RefreshCw className="h-4 w-4" /> Alterar Token / Public Key
                    </Button>
                    <Button variant="destructive" size="sm" onClick={disconnectSaasMp} disabled={saasMpLoading} className="gap-1">
                      {saasMpLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}
                      Desconectar
                    </Button>
                  </div>
                </div>
              )}

              <div className="rounded-lg border border-primary/20 bg-primary/5 p-3 text-xs text-muted-foreground">
                <p className="font-medium text-foreground mb-1 flex items-center gap-1"><Lightbulb size={12} /> Como funciona:</p>
                <ol className="list-decimal list-inside space-y-0.5">
                  <li>Configure seu Access Token acima (obrigatório para PIX e Cartão)</li>
                  <li>Configure a Public Key para habilitar pagamento com Cartão</li>
                  <li>Ative "Exigir Pagamento Antes de Criar" nas configurações abaixo</li>
                  <li>Novos barbeiros escolhem entre PIX ou Cartão ao se cadastrar</li>
                  <li>Após o pagamento, a barbearia é criada automaticamente</li>
                </ol>
              </div>
            </CardContent>
          </Card>

          {/* Other payment settings */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-lg">
                <CreditCard className="h-5 w-5 text-primary" />
                Configurações de Cobrança
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-1">
              {paymentFields.map(renderField)}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="communication">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-lg">
                <MessageSquare className="h-5 w-5 text-primary" />
                Comunicação
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-1">
              {communicationFields.map(renderField)}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="security" className="space-y-4">
          {/* VAPID Push Notifications */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-lg">
                <Bell className="h-5 w-5 text-primary" />
                Web Push — Chaves VAPID
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <p className="text-sm text-muted-foreground">
                As chaves VAPID são obrigatórias para enviar notificações push no navegador.
                Elas são geradas automaticamente na primeira utilização, mas podem ser regeneradas aqui.
              </p>

              <div className="flex items-center gap-3">
                <span className="text-sm font-medium">Status:</span>
                {vapidConfigured ? (
                  <Badge className="bg-green-600 hover:bg-green-700 gap-1">
                    <CheckCircle size={12} /> Configurado ({vapidSource === "env" ? "Variável de ambiente" : "Banco de dados"})
                  </Badge>
                ) : (
                  <Badge variant="destructive" className="gap-1">
                    <XCircle size={12} /> Não configurado
                  </Badge>
                )}
              </div>

              {vapidConfigured && vapidPreview && (
                <div className="space-y-2">
                  <div className="flex items-center gap-2">
                    <Label className="text-xs">Public Key:</Label>
                    <code className="text-xs bg-muted px-2 py-1 rounded font-mono">{vapidPreview}</code>
                  </div>
                  <div className="flex items-center gap-2">
                    <Label className="text-xs">Assinaturas ativas:</Label>
                    <Badge variant="secondary">{vapidSubCount}</Badge>
                  </div>
                </div>
              )}

              <div className="flex gap-2 pt-2">
                <Button
                  onClick={generateVapidKeys}
                  disabled={vapidLoading}
                  variant={vapidConfigured ? "outline" : "default"}
                  size="sm"
                  className="gap-1"
                >
                  {vapidLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
                  {vapidConfigured ? "Regenerar Chaves" : "Gerar Chaves VAPID"}
                </Button>
              </div>

              {vapidConfigured && (
                <div className="rounded-lg border border-yellow-500/20 bg-yellow-500/5 p-3 text-xs text-muted-foreground">
                  <p className="font-medium text-foreground mb-1 flex items-center gap-1"><AlertTriangle className="h-3.5 w-3.5" /> Atenção ao regenerar:</p>
                  <p>Regenerar as chaves VAPID invalida todas as assinaturas push existentes. Os usuários precisarão aceitar notificações novamente.</p>
                </div>
              )}
            </CardContent>
          </Card>

          {/* CRON Secret */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-lg">
                <Shield className="h-5 w-5 text-primary" />
                Segurança — CRON Secret
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <p className="text-sm text-muted-foreground">
                O CRON Secret protege os endpoints de execução automática (lembretes, cobrança).
                Ele é gerado e gerenciado exclusivamente no servidor — nunca é exibido no frontend.
              </p>

              <div className="flex items-center gap-3">
                <span className="text-sm font-medium">Status:</span>
                {cronSecretConfigured ? (
                  <Badge variant="default" className="bg-green-600 hover:bg-green-700">Configurado</Badge>
                ) : (
                  <Badge variant="destructive">Não configurado</Badge>
                )}
              </div>

              {cronSecretConfigured && cronSecretMasked && (
                <div className="flex items-center gap-2">
                  <Input value={cronSecretMasked} readOnly className="flex-1 font-mono" />
                </div>
              )}

              <div className="flex gap-2 pt-2">
                <Button onClick={generateCronSecret} disabled={securityLoading} variant="default" size="sm">
                  <RefreshCw className="h-4 w-4 mr-2" />
                  {cronSecretConfigured ? "Regenerar Secret" : "Gerar Secret"}
                </Button>
                {cronSecretConfigured && (
                  <Button onClick={revokeCronSecret} disabled={securityLoading} variant="destructive" size="sm">
                    <Trash2 className="h-4 w-4 mr-2" />
                    Revogar
                  </Button>
                )}
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
};

export default OwnerSettingsPage;
