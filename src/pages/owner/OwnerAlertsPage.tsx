import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Bell, Plus, Trash2, CheckCircle, AlertTriangle, Info, Building2, Send, Monitor, Megaphone } from "lucide-react";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import { toast } from "sonner";
import { Switch } from "@/components/ui/switch";

type Alert = {
  id: string;
  barbershop_id: string | null;
  message: string;
  type: string;
  severity: string;
  resolved: boolean;
  created_at: string;
  metadata: any;
};

type Barbershop = { id: string; name: string; slug: string };

const severityConfig: Record<string, { label: string; color: string; icon: typeof AlertTriangle }> = {
  info: { label: "Informativo", color: "bg-primary/10 text-primary border-primary/30", icon: Info },
  warning: { label: "Atenção", color: "bg-amber-500/10 text-amber-400 border-amber-500/30", icon: AlertTriangle },
  critical: { label: "Crítico", color: "bg-destructive/10 text-destructive border-destructive/30", icon: AlertTriangle },
};

const OwnerAlertsPage = () => {
  const [alerts, setAlerts] = useState<Alert[]>([]);
  const [barbershops, setBarbershops] = useState<Barbershop[]>([]);
  const [loading, setLoading] = useState(true);
  const [createOpen, setCreateOpen] = useState(false);
  const [sending, setSending] = useState(false);
  const [filterShop, setFilterShop] = useState("all");

  const [form, setForm] = useState({
    barbershop_id: "all",
    message: "",
    severity: "info",
    type: "owner_notice",
    show_as_popup: false,
  });

  const fetchData = async () => {
    const [alertsRes, shopsRes] = await Promise.all([
      supabase.from("alerts").select("*").eq("type", "owner_notice").order("created_at", { ascending: false }).limit(100),
      supabase.from("barbershops").select("id, name, slug").is("deleted_at", null).order("name"),
    ]);
    setAlerts((alertsRes.data as Alert[]) || []);
    setBarbershops((shopsRes.data as Barbershop[]) || []);
    setLoading(false);
  };

  useEffect(() => { fetchData(); }, []);

  const handleSend = async () => {
    if (!form.message.trim()) { toast.error("Escreva uma mensagem"); return; }
    setSending(true);
    try {
      if (form.barbershop_id === "all") {
        // Send to all barbershops
        const inserts = barbershops.map(b => ({
          barbershop_id: b.id,
          message: form.message,
          type: "owner_notice",
          severity: form.severity,
          resolved: false,
          metadata: { sent_by: "owner", show_as_popup: form.show_as_popup },
        }));
        const { error } = await supabase.from("alerts").insert(inserts);
        if (error) throw error;
        toast.success(`Aviso enviado para ${barbershops.length} barbearias`);
      } else {
        const { error } = await supabase.from("alerts").insert({
          barbershop_id: form.barbershop_id,
          message: form.message,
          type: "owner_notice",
          severity: form.severity,
          resolved: false,
          metadata: { sent_by: "owner", show_as_popup: form.show_as_popup },
        });
        if (error) throw error;
        const shopName = barbershops.find(b => b.id === form.barbershop_id)?.name;
        toast.success(`Aviso enviado para ${shopName}`);
      }
      setCreateOpen(false);
      setForm({ barbershop_id: "all", message: "", severity: "info", type: "owner_notice", show_as_popup: false });
      fetchData();
    } catch (e: any) {
      toast.error(e.message || "Erro ao enviar aviso");
    } finally {
      setSending(false);
    }
  };

  const handleResolve = async (id: string) => {
    await supabase.from("alerts").update({ resolved: true, resolved_at: new Date().toISOString() }).eq("id", id);
    toast.success("Aviso marcado como resolvido");
    fetchData();
  };

  const handleDelete = async (id: string) => {
    await supabase.from("alerts").delete().eq("id", id);
    toast.success("Aviso removido");
    fetchData();
  };

  const shopMap = new Map(barbershops.map(b => [b.id, b.name]));
  const filtered = alerts.filter(a => filterShop === "all" || a.barbershop_id === filterShop);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold flex items-center gap-2">
            <Bell className="h-5 w-5 sm:h-6 sm:w-6 text-primary" />
            Avisos às Barbearias
          </h1>
          <p className="text-xs sm:text-sm text-muted-foreground mt-1">
            Envie comunicados e alertas para barbearias específicas ou todas de uma vez.
          </p>
        </div>
        <Button onClick={() => setCreateOpen(true)} className="gap-2 shrink-0 w-full sm:w-auto">
          <Plus className="h-4 w-4" /> Novo Aviso
        </Button>
      </div>

      {/* Filter */}
      <div className="flex flex-col sm:flex-row gap-2">
        <Select value={filterShop} onValueChange={setFilterShop}>
          <SelectTrigger className="w-full sm:w-64">
            <SelectValue placeholder="Filtrar por barbearia" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Todas as Barbearias</SelectItem>
            {barbershops.map(b => (
              <SelectItem key={b.id} value={b.id}>{b.name}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Badge variant="outline" className="h-9 px-3 flex items-center gap-1 shrink-0">
          {filtered.length} aviso(s)
        </Badge>
      </div>

      {/* Alerts List */}
      {loading ? (
        <div className="space-y-3">
          {Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-20 w-full rounded-xl" />)}
        </div>
      ) : filtered.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center">
            <Bell className="h-12 w-12 mx-auto mb-3 text-muted-foreground/30" />
            <p className="text-muted-foreground">Nenhum aviso enviado ainda.</p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {filtered.map(alert => {
            const sev = severityConfig[alert.severity] || severityConfig.info;
            const SevIcon = sev.icon;
            return (
              <Card key={alert.id} className={`transition-all ${alert.resolved ? "opacity-50" : ""}`}>
                <CardContent className="p-4 sm:p-5">
                  <div className="flex flex-col sm:flex-row sm:items-start gap-3">
                    <div className={`p-2 rounded-lg border shrink-0 ${sev.color}`}>
                      <SevIcon className="h-4 w-4" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2 mb-1">
                        <Badge variant="outline" className="text-xs gap-1">
                          <Building2 className="h-3 w-3" />
                          {shopMap.get(alert.barbershop_id || "") || "Desconhecida"}
                        </Badge>
                         <Badge className={`text-xs border ${sev.color}`}>
                          {sev.label}
                        </Badge>
                         {alert.metadata?.show_as_popup && (
                           <Badge className="text-xs bg-violet-500/10 text-violet-400 border-violet-500/30 gap-1">
                             <Monitor className="h-3 w-3" /> Pop-up
                           </Badge>
                         )}
                        {alert.resolved && (
                          <Badge className="text-xs bg-emerald-500/10 text-emerald-400 border-emerald-500/30">
                            Resolvido
                          </Badge>
                        )}
                      </div>
                      <p className="text-sm leading-relaxed">{alert.message}</p>
                      <p className="text-xs text-muted-foreground mt-1.5">
                        {format(new Date(alert.created_at), "dd/MM/yyyy 'às' HH:mm", { locale: ptBR })}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      {!alert.resolved && (
                        <Button size="sm" variant="outline" className="h-8 gap-1 text-xs" onClick={() => handleResolve(alert.id)}>
                          <CheckCircle className="h-3.5 w-3.5" /> Resolver
                        </Button>
                      )}
                      <Button size="sm" variant="ghost" className="h-8 w-8 p-0 text-muted-foreground hover:text-destructive" onClick={() => handleDelete(alert.id)}>
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {/* Create Dialog */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Send className="h-5 w-5 text-primary" />
              Enviar Aviso
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label>Destinatário</Label>
              <Select value={form.barbershop_id} onValueChange={(v) => setForm(f => ({ ...f, barbershop_id: v }))}>
                <SelectTrigger>
                  <SelectValue placeholder="Selecione a barbearia" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all"><span className="flex items-center gap-1.5"><Megaphone size={12} /> Todas as Barbearias</span></SelectItem>
                  {barbershops.map(b => (
                    <SelectItem key={b.id} value={b.id}>{b.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Severidade</Label>
              <Select value={form.severity} onValueChange={(v) => setForm(f => ({ ...f, severity: v }))}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="info">
                    <span className="flex items-center gap-2">
                      <Info className="h-3.5 w-3.5" />
                      Informativo
                    </span>
                  </SelectItem>
                  <SelectItem value="warning">
                    <span className="flex items-center gap-2">
                      <AlertTriangle className="h-3.5 w-3.5" />
                      Atenção
                    </span>
                  </SelectItem>
                  <SelectItem value="critical">
                    <span className="flex items-center gap-2">
                      <AlertTriangle className="h-3.5 w-3.5" />
                      Crítico
                    </span>
                  </SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Mensagem</Label>
              <Textarea
                value={form.message}
                onChange={(e) => setForm(f => ({ ...f, message: e.target.value }))}
                placeholder="Ex: Manutenção programada para amanhã às 02:00..."
                rows={4}
              />
            </div>
            {form.severity === "critical" && (
              <div className="flex items-center justify-between gap-3 p-3 rounded-lg border border-destructive/20 bg-destructive/5">
                <div className="flex-1 min-w-0">
                  <Label className="text-sm font-medium flex items-center gap-2">
                    <Monitor className="h-4 w-4 text-destructive" />
                    Exibir como Pop-up
                  </Label>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    O aviso aparecerá em uma janela modal que o admin precisa confirmar antes de continuar.
                  </p>
                </div>
                <Switch
                  checked={form.show_as_popup}
                  onCheckedChange={(v) => setForm(f => ({ ...f, show_as_popup: v }))}
                />
              </div>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setCreateOpen(false)}>Cancelar</Button>
            <Button onClick={handleSend} disabled={sending} className="gap-2">
              <Send className="h-4 w-4" />
              {sending ? "Enviando..." : "Enviar Aviso"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default OwnerAlertsPage;
