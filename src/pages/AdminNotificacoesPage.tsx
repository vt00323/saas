import { useState } from "react";
import FeatureGate from "@/components/admin/FeatureGate";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useTenant } from "@/contexts/TenantContext";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { toast } from "@/hooks/use-toast";
import {
  MessageCircle, Send, History, Wifi, WifiOff,
  CheckCircle, XCircle, Clock, RefreshCw, Bell, AlertCircle, QrCode,
  CalendarDays, Info, Zap
} from "lucide-react";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import { whatsappService } from "@/services/whatsapp";

// Group notification types by category
const CATEGORY_MAP: Record<string, { category: string; label: string; description: string; icon: React.ElementType }> = {
  confirmation_today: { category: "agendamentos", label: "Confirmação — Hoje", description: "Enviada ao confirmar agendamento para o mesmo dia", icon: CheckCircle },
  confirmation_future: { category: "agendamentos", label: "Confirmação — Data Futura", description: "Enviada ao confirmar agendamento para dias seguintes", icon: CalendarDays },
  appointment_confirmation: { category: "agendamentos", label: "Confirmação de Agendamento", description: "Enviada quando um novo agendamento é criado", icon: CheckCircle },
  appointment_cancellation: { category: "agendamentos", label: "Cancelamento", description: "Enviada quando um agendamento é cancelado", icon: XCircle },
  barber_new_appointment: { category: "agendamentos", label: "Notificar Profissional", description: "Enviada ao barbeiro quando há novo agendamento", icon: Bell },
  payment_approved: { category: "agendamentos", label: "Pagamento Aprovado", description: "Enviada quando o pagamento é confirmado", icon: Zap },
  reminder_24h: { category: "lembretes", label: "Lembrete 24h Antes", description: "Enviada automaticamente 24 horas antes", icon: Clock },
  reminder_2h: { category: "lembretes", label: "Lembrete 2h Antes", description: "Enviada automaticamente 2 horas antes", icon: Clock },
  appointment_reminder: { category: "lembretes", label: "Lembrete Geral", description: "Lembrete configurável por horas", icon: Clock },
  custom_message: { category: "mensagens", label: "Mensagem Personalizada", description: "Envie mensagens avulsas para clientes", icon: MessageCircle },
};

const TEMPLATE_VARIABLES = ["{nome}", "{data}", "{hora}", "{servico}", "{barbeiro}", "{barbearia}"];

const callWhatsApp = async (action: string, params: Record<string, unknown> = {}) => {
  const res = await supabase.functions.invoke("whatsapp-evolution", {
    body: { action, ...params },
  });
  if (res.error) throw new Error(res.error.message);
  return res.data;
};

const VariablesTooltip = () => (
  <TooltipProvider>
    <Tooltip>
      <TooltipTrigger asChild>
        <Button variant="ghost" size="sm" className="h-6 px-2 text-xs gap-1 text-muted-foreground">
          <Info size={12} /> Variáveis
        </Button>
      </TooltipTrigger>
      <TooltipContent side="top" className="max-w-xs">
        <p className="text-xs font-medium mb-1">Variáveis disponíveis:</p>
        <div className="flex flex-wrap gap-1">
          {TEMPLATE_VARIABLES.map(v => (
            <Badge key={v} variant="secondary" className="text-xs font-mono">{v}</Badge>
          ))}
        </div>
      </TooltipContent>
    </Tooltip>
  </TooltipProvider>
);

const SettingCard = ({ setting, onToggle, onUpdateTemplate, isPending }: {
  setting: any;
  onToggle: (id: string, enabled: boolean) => void;
  onUpdateTemplate: (id: string, template?: string, hours_before?: number) => void;
  isPending: boolean;
}) => {
  const config = CATEGORY_MAP[setting.notification_type];
  if (!config) return null;
  const Icon = config.icon;

  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-lg bg-primary/10">
              <Icon size={18} className="text-primary" />
            </div>
            <div>
              <CardTitle className="text-base">{config.label}</CardTitle>
              <CardDescription className="text-xs">{config.description}</CardDescription>
            </div>
          </div>
          <Switch
            checked={setting.enabled}
            onCheckedChange={(checked) => onToggle(setting.id, checked)}
            disabled={isPending}
          />
        </div>
      </CardHeader>
      {setting.notification_type !== "custom_message" && (
        <CardContent className="space-y-3">
          {setting.notification_type === "appointment_reminder" && (
            <div className="space-y-1.5">
              <Label>Horas antes do agendamento</Label>
              <Input
                type="number"
                value={setting.hours_before || 24}
                onChange={(e) => onUpdateTemplate(setting.id, undefined, parseInt(e.target.value))}
                className="w-32"
              />
            </div>
          )}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <Label>Template da mensagem</Label>
              <VariablesTooltip />
            </div>
            <Textarea
              defaultValue={setting.template || ""}
              onBlur={(e) => onUpdateTemplate(setting.id, e.target.value)}
              rows={3}
              placeholder="Use as variáveis disponíveis no tooltip acima"
            />
          </div>
        </CardContent>
      )}
    </Card>
  );
};

const AdminNotificacoesPage = () => {
  const queryClient = useQueryClient();
  const { barbershopId } = useTenant();
  const [sendPhone, setSendPhone] = useState("");
  const [sendMessage, setSendMessage] = useState("");

  // Connection status
  const { data: connectionStatus, isLoading: statusLoading, refetch: refetchStatus } = useQuery({
    queryKey: ["whatsapp-status"],
    queryFn: () => whatsappService.getStatus(),
    refetchInterval: 30000,
  });

  // Notification settings — filtered by tenant
  const { data: settings, isLoading: settingsLoading } = useQuery({
    queryKey: ["notification-settings", barbershopId],
    queryFn: () => callWhatsApp("get-settings", { barbershop_id: barbershopId }),
    enabled: !!barbershopId,
  });

  // Notification logs — filtered by tenant
  const { data: logsData, isLoading: logsLoading } = useQuery({
    queryKey: ["notification-logs", barbershopId],
    queryFn: () => callWhatsApp("get-logs", { limit: 50, offset: 0, barbershop_id: barbershopId }),
    enabled: !!barbershopId,
  });

  // QR Code
  const [qrOpen, setQrOpen] = useState(false);
  const { data: qrData, isLoading: qrLoading, refetch: refetchQr } = useQuery({
    queryKey: ["whatsapp-qrcode"],
    queryFn: () => whatsappService.getQrCode(),
    enabled: qrOpen,
    refetchInterval: qrOpen ? 15000 : false,
  });

  // Toggle setting
  const toggleMutation = useMutation({
    mutationFn: async ({ id, enabled }: { id: string; enabled: boolean }) => {
      return callWhatsApp("update-settings", { id, enabled });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["notification-settings"] });
      toast({ title: "Configuração atualizada!" });
    },
    onError: (err: Error) => {
      toast({ title: "Erro", description: err.message, variant: "destructive" });
    },
  });

  // Update template
  const templateMutation = useMutation({
    mutationFn: async ({ id, template, hours_before }: { id: string; template?: string; hours_before?: number }) => {
      return callWhatsApp("update-settings", { id, template, hours_before });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["notification-settings"] });
      toast({ title: "Template atualizado!" });
    },
    onError: (err: Error) => {
      toast({ title: "Erro", description: err.message, variant: "destructive" });
    },
  });

  // Send message
  const sendMutation = useMutation({
    mutationFn: async ({ phone, message }: { phone: string; message: string }) => {
      return whatsappService.sendText({ phone, message, notificationType: "custom_message", barbershop_id: barbershopId || undefined });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["notification-logs"] });
      toast({ title: "Mensagem enviada com sucesso!" });
      setSendPhone("");
      setSendMessage("");
    },
    onError: (err: Error) => {
      toast({ title: "Erro ao enviar", description: err.message, variant: "destructive" });
    },
  });

  const isConnected = connectionStatus?.connected === true;
  const logs = logsData?.data || [];
  const totalLogs = logsData?.count || 0;

  // Group settings by category
  const settingsByCategory = (settings || []).reduce((acc: Record<string, any[]>, s: any) => {
    const cat = CATEGORY_MAP[s.notification_type]?.category || "outros";
    if (!acc[cat]) acc[cat] = [];
    acc[cat].push(s);
    return acc;
  }, {} as Record<string, any[]>);

  const handleToggle = (id: string, enabled: boolean) => toggleMutation.mutate({ id, enabled });
  const handleUpdateTemplate = (id: string, template?: string, hours_before?: number) => {
    templateMutation.mutate({ id, template, hours_before });
  };

  return (
    <FeatureGate feature="whatsapp" planName="Pro">
      <div className="space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold">Notificações WhatsApp</h1>
            <p className="text-muted-foreground text-sm">Gerencie notificações automáticas via WhatsApp</p>
          </div>
          <div className="flex items-center gap-3">
            <Badge variant="outline" className="text-xs px-2 py-1 gap-1">
              <Zap size={12} /> {whatsappService.getProviderName()}
            </Badge>
            <Badge variant={isConnected ? "default" : "destructive"} className="flex items-center gap-1.5 px-3 py-1.5">
              {isConnected ? <Wifi size={14} /> : <WifiOff size={14} />}
              {statusLoading ? "Verificando..." : isConnected ? "Conectado" : "Desconectado"}
            </Badge>
            <Button variant="outline" size="sm" onClick={() => refetchStatus()}>
              <RefreshCw size={14} />
            </Button>
          </div>
        </div>

        {/* Disconnected alert with QR */}
        {!isConnected && !statusLoading && (
          <Card className="border-destructive/50 bg-destructive/5">
            <CardContent className="flex items-center justify-between p-4">
              <div className="flex items-center gap-3">
                <AlertCircle className="text-destructive" size={20} />
                <div>
                  <p className="font-medium text-destructive">WhatsApp não conectado</p>
                  <p className="text-sm text-muted-foreground">Escaneie o QR Code para conectar.</p>
                </div>
              </div>
              <Dialog open={qrOpen} onOpenChange={setQrOpen}>
                <DialogTrigger asChild>
                  <Button variant="outline" size="sm" className="shrink-0">
                    <QrCode size={16} className="mr-2" /> QR Code
                  </Button>
                </DialogTrigger>
                <DialogContent className="sm:max-w-md">
                  <DialogHeader>
                    <DialogTitle className="flex items-center gap-2">
                      <QrCode size={20} /> Conectar WhatsApp
                    </DialogTitle>
                  </DialogHeader>
                  <div className="flex flex-col items-center gap-4 py-4">
                    {qrLoading ? (
                      <div className="w-64 h-64 flex items-center justify-center bg-secondary rounded-lg">
                        <RefreshCw size={24} className="animate-spin text-muted-foreground" />
                      </div>
                    ) : qrData?.image ? (
                      <img src={qrData.image} alt="QR Code WhatsApp" className="w-64 h-64 rounded-lg border border-border" />
                    ) : (
                      <div className="w-64 h-64 flex flex-col items-center justify-center bg-secondary rounded-lg text-center p-4">
                        <AlertCircle size={24} className="text-muted-foreground mb-2" />
                        <p className="text-sm text-muted-foreground">
                          {qrData?.connected ? "WhatsApp já está conectado!" : "Não foi possível gerar o QR Code."}
                        </p>
                      </div>
                    )}
                    <p className="text-sm text-muted-foreground text-center">
                      WhatsApp → Menu (⋮) → Aparelhos conectados → Conectar
                    </p>
                    <Button variant="outline" size="sm" onClick={() => refetchQr()}>
                      <RefreshCw size={14} className="mr-2" /> Atualizar
                    </Button>
                  </div>
                </DialogContent>
              </Dialog>
            </CardContent>
          </Card>
        )}

        {/* Tabs */}
        <Tabs defaultValue="agendamentos" className="space-y-4">
          <TabsList className="grid w-full grid-cols-2 sm:grid-cols-4">
            <TabsTrigger value="agendamentos" className="flex items-center gap-1.5 text-xs sm:text-sm">
              <CalendarDays size={14} /> Agendamentos
            </TabsTrigger>
            <TabsTrigger value="lembretes" className="flex items-center gap-1.5 text-xs sm:text-sm">
              <Clock size={14} /> Lembretes
            </TabsTrigger>
            <TabsTrigger value="mensagens" className="flex items-center gap-1.5 text-xs sm:text-sm">
              <Send size={14} /> Mensagens
            </TabsTrigger>
            <TabsTrigger value="historico" className="flex items-center gap-1.5 text-xs sm:text-sm">
              <History size={14} /> Histórico
            </TabsTrigger>
          </TabsList>

          {/* AGENDAMENTOS */}
          <TabsContent value="agendamentos" className="space-y-4">
            {settingsLoading ? (
              <p className="text-muted-foreground">Carregando...</p>
            ) : (
              (settingsByCategory["agendamentos"] || []).map((s: any) => (
                <SettingCard
                  key={s.id}
                  setting={s}
                  onToggle={handleToggle}
                  onUpdateTemplate={handleUpdateTemplate}
                  isPending={toggleMutation.isPending}
                />
              ))
            )}
            {!settingsLoading && !(settingsByCategory["agendamentos"]?.length) && (
              <p className="text-muted-foreground text-center py-8">Nenhuma configuração de agendamento encontrada.</p>
            )}
          </TabsContent>

          {/* LEMBRETES */}
          <TabsContent value="lembretes" className="space-y-4">
            {settingsLoading ? (
              <p className="text-muted-foreground">Carregando...</p>
            ) : (
              (settingsByCategory["lembretes"] || []).map((s: any) => (
                <SettingCard
                  key={s.id}
                  setting={s}
                  onToggle={handleToggle}
                  onUpdateTemplate={handleUpdateTemplate}
                  isPending={toggleMutation.isPending}
                />
              ))
            )}
            {!settingsLoading && !(settingsByCategory["lembretes"]?.length) && (
              <p className="text-muted-foreground text-center py-8">Nenhuma configuração de lembrete encontrada.</p>
            )}
          </TabsContent>

          {/* MENSAGENS */}
          <TabsContent value="mensagens">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <MessageCircle size={18} /> Enviar Mensagem
                </CardTitle>
                <CardDescription>Envie mensagens avulsas ou de teste via WhatsApp</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-1.5">
                  <Label>Telefone (com DDD e código do país)</Label>
                  <Input
                    value={sendPhone}
                    onChange={(e) => setSendPhone(e.target.value)}
                    placeholder="5511999999999"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Mensagem</Label>
                  <Textarea
                    value={sendMessage}
                    onChange={(e) => setSendMessage(e.target.value)}
                    placeholder="Digite sua mensagem..."
                    rows={4}
                  />
                </div>
                <div className="flex gap-2">
                  <Button
                    onClick={() => sendMutation.mutate({ phone: sendPhone, message: sendMessage })}
                    disabled={!sendPhone || !sendMessage || sendMutation.isPending}
                    className="flex-1"
                  >
                    <Send size={16} className="mr-2" />
                    {sendMutation.isPending ? "Enviando..." : "Enviar"}
                  </Button>
                  <Button
                    variant="outline"
                    onClick={() => sendMutation.mutate({
                      phone: sendPhone,
                      message: "🔔 Teste de notificação! Se recebeu esta mensagem, a integração está funcionando."
                    })}
                    disabled={!sendPhone || sendMutation.isPending}
                  >
                    <Bell size={16} className="mr-2" /> Teste Rápido
                  </Button>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          {/* HISTÓRICO */}
          <TabsContent value="historico">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <History size={18} /> Histórico de Envios
                </CardTitle>
                <CardDescription>{totalLogs} notificações registradas</CardDescription>
              </CardHeader>
              <CardContent>
                {logsLoading ? (
                  <p className="text-muted-foreground">Carregando...</p>
                ) : logs.length === 0 ? (
                  <p className="text-muted-foreground text-center py-8">Nenhuma notificação enviada ainda.</p>
                ) : (
                  <div className="space-y-2">
                    {logs.map((log: any) => (
                      <div key={log.id} className="flex items-center justify-between p-3 rounded-lg bg-secondary/50 border border-border">
                        <div className="flex items-center gap-3 min-w-0">
                          {log.status === "sent" ? (
                            <CheckCircle size={16} className="text-primary shrink-0" />
                          ) : (
                            <XCircle size={16} className="text-destructive shrink-0" />
                          )}
                          <div className="min-w-0">
                            <p className="text-sm font-medium truncate">
                              {log.recipient_name || log.recipient_phone}
                            </p>
                            <p className="text-xs text-muted-foreground truncate">{log.message}</p>
                            <Badge variant="outline" className="text-[10px] mt-1">
                              {CATEGORY_MAP[log.notification_type]?.label || log.notification_type}
                            </Badge>
                          </div>
                        </div>
                        <div className="text-right shrink-0 ml-3">
                          <Badge variant={log.status === "sent" ? "default" : "destructive"} className="text-xs">
                            {log.status === "sent" ? "Enviado" : "Falhou"}
                          </Badge>
                          <p className="text-xs text-muted-foreground mt-1">
                            {format(new Date(log.created_at), "dd/MM HH:mm", { locale: ptBR })}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </FeatureGate>
  );
};

export default AdminNotificacoesPage;
