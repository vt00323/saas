import { useEffect, useState, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import { AlertTriangle, CheckCircle, Info, X, Users, Scissors, Clock, MessageSquare, ShieldAlert } from "lucide-react";
import { Link as RouterLink } from "react-router-dom";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";

type OwnerAlert = {
  id: string;
  message: string;
  severity: string;
  resolved: boolean;
  created_at: string;
  metadata?: any;
};

type SystemCheck = {
  id: string;
  message: string;
  severity: "info" | "warning" | "critical";
  icon: typeof AlertTriangle;
  link?: string;
  linkText?: string;
};

const severityStyles: Record<string, { bg: string; border: string; text: string; icon: typeof AlertTriangle }> = {
  info: { bg: "bg-primary/5", border: "border-primary/30", text: "text-primary", icon: Info },
  warning: { bg: "bg-amber-500/5", border: "border-amber-500/30", text: "text-amber-500", icon: AlertTriangle },
  critical: { bg: "bg-destructive/5", border: "border-destructive/30", text: "text-destructive", icon: AlertTriangle },
};

interface AdminAlertsProps {
  barbershopId: string | null;
  mpConnected: boolean | null;
}

const AdminAlerts = ({ barbershopId, mpConnected }: AdminAlertsProps) => {
  const [expanded, setExpanded] = useState(false);
  const [ownerAlerts, setOwnerAlerts] = useState<OwnerAlert[]>([]);
  const [systemChecks, setSystemChecks] = useState<SystemCheck[]>([]);
  const [dismissed, setDismissed] = useState<Set<string>>(new Set());
  const [popupAlert, setPopupAlert] = useState<OwnerAlert | null>(null);
  const [popupDismissed, setPopupDismissed] = useState<Set<string>>(() => {
    try {
      const stored = sessionStorage.getItem("dismissed_popup_alerts");
      return stored ? new Set(JSON.parse(stored)) : new Set();
    } catch { return new Set(); }
  });

  useEffect(() => {
    if (!barbershopId) return;

    // Fetch owner-sent alerts
    const fetchAlerts = async () => {
      const { data } = await supabase
        .from("alerts")
        .select("id, message, severity, resolved, created_at, metadata")
        .eq("barbershop_id", barbershopId)
        .eq("type", "owner_notice")
        .eq("resolved", false)
        .order("created_at", { ascending: false })
        .limit(10);
      setOwnerAlerts((data as OwnerAlert[]) || []);
    };

    // Run system checks
    const runSystemChecks = async () => {
      const checks: SystemCheck[] = [];

      const [barbersRes, servicesRes, settingsRes, whatsappRes] = await Promise.all([
        supabase.from("barbers").select("id").eq("barbershop_id", barbershopId).eq("is_active", true).limit(1),
        supabase.from("services").select("id").eq("barbershop_id", barbershopId).eq("is_active", true).limit(1),
        supabase.from("barbershop_settings").select("business_hours, phone, address").eq("barbershop_id", barbershopId).maybeSingle(),
        supabase.from("integrations").select("id").eq("barbershop_id", barbershopId).eq("type", "evolution_api").eq("status", "active").maybeSingle(),
      ]);

      if (!barbersRes.data?.length) {
        checks.push({
          id: "sys_no_barbers",
          message: "Nenhum profissional cadastrado. Adicione pelo menos um barbeiro para receber agendamentos.",
          severity: "critical",
          icon: Users,
          link: "/admin/barbeiros",
          linkText: "Adicionar Profissional →",
        });
      }

      if (!servicesRes.data?.length) {
        checks.push({
          id: "sys_no_services",
          message: "Nenhum serviço cadastrado. Cadastre seus serviços para que os clientes possam agendar.",
          severity: "critical",
          icon: Scissors,
          link: "/admin/servicos",
          linkText: "Cadastrar Serviço →",
        });
      }

      const settings = settingsRes.data;
      if (settings) {
        const bh = settings.business_hours as any[];
        const hasHours = bh && Array.isArray(bh) && bh.some((d: any) => d.hours && d.hours.length > 0);
        if (!hasHours) {
          checks.push({
            id: "sys_no_hours",
            message: "Horários de funcionamento não configurados. Defina os dias e horários de atendimento.",
            severity: "warning",
            icon: Clock,
            link: "/admin/site",
            linkText: "Configurar Horários →",
          });
        }
        if (!settings.phone && !settings.address) {
          checks.push({
            id: "sys_no_contact",
            message: "Informações de contato incompletas. Adicione telefone e endereço para seus clientes.",
            severity: "info",
            icon: Info,
            link: "/admin/site",
            linkText: "Completar Perfil →",
          });
        }
      }

      if (!whatsappRes.data) {
        checks.push({
          id: "sys_no_whatsapp",
          message: "WhatsApp não configurado. Ative para enviar lembretes automáticos aos clientes.",
          severity: "info",
          icon: MessageSquare,
          link: "/admin/notificacoes",
          linkText: "Configurar WhatsApp →",
        });
      }

      setSystemChecks(checks);
    };

    fetchAlerts();
    runSystemChecks();
  }, [barbershopId]);

  // Show popup for critical alerts with show_as_popup flag
  useEffect(() => {
    if (ownerAlerts.length === 0) return;
    const pendingPopup = ownerAlerts.find(
      a => a.metadata?.show_as_popup && a.severity === "critical" && !popupDismissed.has(a.id)
    );
    if (pendingPopup && (!popupAlert || popupAlert.id !== pendingPopup.id)) {
      setPopupAlert(pendingPopup);
    }
  }, [ownerAlerts, popupDismissed]);

  const dismissPopup = useCallback((id: string) => {
    setPopupAlert(null);
    setPopupDismissed(prev => {
      const next = new Set(prev).add(id);
      try { sessionStorage.setItem("dismissed_popup_alerts", JSON.stringify([...next])); } catch {}
      return next;
    });
    // Check if there's another popup to show
    setTimeout(() => {
      const next = ownerAlerts.find(
        a => a.metadata?.show_as_popup && a.severity === "critical" && a.id !== id && !popupDismissed.has(a.id)
      );
      if (next) setPopupAlert(next);
    }, 300);
  }, [ownerAlerts, popupDismissed]);

  const handleDismiss = (id: string) => {
    setDismissed(prev => new Set(prev).add(id));
  };

  const visibleAlerts = ownerAlerts.filter(a => !dismissed.has(a.id));
  const visibleSystemChecks = systemChecks.filter(c => !dismissed.has(c.id));
  const showMp = mpConnected === false && !dismissed.has("mp_warning");
  const total = visibleAlerts.length + visibleSystemChecks.length + Number(showMp);
  const shownChecks = expanded ? visibleSystemChecks : visibleSystemChecks.slice(0, 2);
  const shownAlerts = expanded ? visibleAlerts : visibleAlerts.slice(0, Math.max(0, 2 - shownChecks.length));
  const hasAny = total > 0;

  if (!hasAny) {
    return (
      <div className="text-center py-6">
        <CheckCircle size={40} className="mx-auto mb-2 text-emerald-500 opacity-60" />
        <p className="text-sm text-muted-foreground">Não há avisos importantes no momento.</p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {/* Critical popup dialog */}
      <Dialog open={!!popupAlert} onOpenChange={(open) => { if (!open && popupAlert) dismissPopup(popupAlert.id); }}>
        <DialogContent className="sm:max-w-md border-destructive/50">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-destructive">
              <ShieldAlert className="h-5 w-5" />
              Aviso Crítico
            </DialogTitle>
          </DialogHeader>
          <div className="py-2">
            <div className="p-4 rounded-lg bg-destructive/5 border border-destructive/20">
              <p className="text-sm leading-relaxed font-medium">{popupAlert?.message}</p>
            </div>
            <p className="text-xs text-muted-foreground mt-3 text-center">
              Enviado pela administração do sistema
            </p>
          </div>
          <DialogFooter>
            <Button
              onClick={() => popupAlert && dismissPopup(popupAlert.id)}
              className="w-full gap-2"
              variant="destructive"
            >
              <CheckCircle className="h-4 w-4" />
              Entendido
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* System checks (auto-generated) */}
      {shownChecks.map(check => {
        const sev = severityStyles[check.severity] || severityStyles.info;
        const CheckIcon = check.icon;
        return (
          <div key={check.id} className={`flex items-start gap-3 p-3 rounded-lg border ${sev.bg} ${sev.border}`}>
            <CheckIcon size={18} className={`${sev.text} shrink-0 mt-0.5`} />
            <div className="flex-1 min-w-0">
              <p className="text-sm leading-relaxed">{check.message}</p>
              {check.link && (
                <RouterLink to={check.link} className="text-xs text-primary hover:underline mt-1 inline-block">
                  {check.linkText}
                </RouterLink>
              )}
            </div>
            <button onClick={() => handleDismiss(check.id)} className="p-0.5 rounded hover:bg-muted shrink-0">
              <X size={14} className="text-muted-foreground" />
            </button>
          </div>
        );
      })}

      {/* Owner-sent alerts */}
      {shownAlerts.map(alert => {
        const sev = severityStyles[alert.severity] || severityStyles.info;
        const SevIcon = sev.icon;
        return (
          <div key={alert.id} className={`flex items-start gap-3 p-3 rounded-lg border ${sev.bg} ${sev.border}`}>
            <SevIcon size={18} className={`${sev.text} shrink-0 mt-0.5`} />
            <p className="text-sm flex-1 leading-relaxed">{alert.message}</p>
            <button onClick={() => handleDismiss(alert.id)} className="p-0.5 rounded hover:bg-muted shrink-0">
              <X size={14} className="text-muted-foreground" />
            </button>
          </div>
        );
      })}

      {/* Mercado Pago warning */}
      {showMp && (expanded || shownChecks.length + shownAlerts.length < 2) && (
        <div className="flex items-start gap-3 p-3 rounded-lg border border-amber-500/30 bg-amber-500/5">
          <AlertTriangle size={18} className="text-amber-500 shrink-0 mt-0.5" />
          <div className="flex-1">
            <p className="text-sm font-semibold">Mercado Pago não configurado</p>
            <p className="text-xs text-muted-foreground mt-1">
              Configure o Mercado Pago para receber pagamentos online (Pix, Cartão).
            </p>
            <RouterLink to="/admin/site" className="text-xs text-primary hover:underline mt-1.5 inline-block">
              Ir para Configurações →
            </RouterLink>
          </div>
          <button onClick={() => handleDismiss("mp_warning")} className="p-0.5 rounded hover:bg-muted shrink-0">
            <X size={14} className="text-muted-foreground" />
          </button>
        </div>
      )}
      {total > 2 && (
        <Button variant="ghost" size="sm" className="w-full text-primary" onClick={() => setExpanded(!expanded)}>
          {expanded ? "Ver menos" : `Ver mais (${total - 2})`}
        </Button>
      )}
    </div>
  );
};

export default AdminAlerts;
