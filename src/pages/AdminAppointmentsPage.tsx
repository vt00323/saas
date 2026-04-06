import { useState, useEffect } from "react";
import { useSearchParams } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useTenant } from "@/contexts/TenantContext";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Trash2, CalendarDays, CheckCircle, Loader2, Bell, MessageCircle, CheckCheck, AlertCircle, CheckSquare, Filter, XCircle, Smartphone } from "lucide-react";
import { notifyClientConfirmed, notifyClientRejected, notifyClientCancelled } from "@/services/whatsapp/clientNotifications";

type Appointment = {
  id: string;
  appointment_date: string;
  appointment_time: string;
  status: string;
  barber_id: string;
  barber_name?: string;
  service_name?: string;
  service_duration?: number;
  client_name?: string;
  client_phone?: string;
  guest_name?: string;
  guest_phone?: string;
  notification_sent?: boolean;
};

const isAppointmentPast = (a: Appointment) => {
  const now = new Date();
  const duration = a.service_duration || 30;
  const [h, m] = a.appointment_time.split(":").map(Number);
  const end = new Date(a.appointment_date + "T00:00:00");
  end.setHours(h, m + duration, 0, 0);
  return now > end;
};

const AdminAppointmentsPage = () => {
  const { toast } = useToast();
  const { barbershopId } = useTenant();
  const [searchParams, setSearchParams] = useSearchParams();
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [confirmingId, setConfirmingId] = useState<string | null>(null);
  const [rejectingAppointment, setRejectingAppointment] = useState<Appointment | null>(null);
  const [rejectReason, setRejectReason] = useState("");
  const [rejectLoading, setRejectLoading] = useState(false);
  const [notifyingId, setNotifyingId] = useState<string | null>(null);
  const [autoNotifEnabled, setAutoNotifEnabled] = useState(false);
  const idFilter = searchParams.get("id") || "";
  const [statusFilter, setStatusFilter] = useState<string>(idFilter ? "all" : (searchParams.get("status") || "pending"));
  const [dateFilter, setDateFilter] = useState<string>(idFilter ? "" : (searchParams.get("date") || ""));


  useEffect(() => {
    fetchAppointments();
    fetchAutoNotifSetting();
  }, []);

  // Auto-complete check every 60 seconds using ref to avoid stale closure
  useEffect(() => {
    const interval = setInterval(() => {
      setAppointments(prev => {
        const now = new Date();
        const toComplete = prev.filter(a => a.status === "confirmed" && isAppointmentPast(a));
        const toNoShow = prev.filter(a => a.status === "pending" && isAppointmentPast(a));
        if (toComplete.length === 0 && toNoShow.length === 0) return prev;
        // Fire updates to DB
        toComplete.forEach(a => {
          supabase.from("appointments").update({ status: "completed" }).eq("id", a.id).then(() => {});
        });
        toNoShow.forEach(a => {
          supabase.from("appointments").update({ status: "no_show" }).eq("id", a.id).then(() => {});
        });
        return prev.map(a =>
          toComplete.some(tc => tc.id === a.id) ? { ...a, status: "completed" } :
          toNoShow.some(tc => tc.id === a.id) ? { ...a, status: "no_show" } : a
        );
      });
    }, 60000);
    return () => clearInterval(interval);
  }, []);



  const fetchAutoNotifSetting = async () => {
    const { data } = await supabase
      .from("notification_settings")
      .select("enabled")
      .eq("notification_type", "appointment_confirmation")
      .single();
    setAutoNotifEnabled(!!data?.enabled);
  };

  const fetchAppointments = async () => {
    if (!barbershopId) return;
    const { data } = await supabase
      .from("appointments")
      .select("id, appointment_date, appointment_time, status, barber_id, service_id, user_id, guest_name, guest_phone")
      .eq("barbershop_id", barbershopId)
      .order("appointment_date", { ascending: false });

    if (!data) return;

    const barberIds = [...new Set(data.map(a => a.barber_id))];
    const serviceIds = [...new Set(data.map(a => a.service_id))];
    const userIds = [...new Set(data.filter(a => a.user_id).map(a => a.user_id))];

    const appointmentIds = data.map(a => a.id);

    const [barbers, services, profiles, notifLogs] = await Promise.all([
      barberIds.length ? supabase.from("barbers").select("id, name").in("id", barberIds) : { data: [] },
      serviceIds.length ? supabase.from("services").select("id, name, duration_minutes").in("id", serviceIds) : { data: [] },
      userIds.length ? supabase.from("profiles").select("user_id, full_name, phone").in("user_id", userIds) : { data: [] },
      appointmentIds.length ? supabase.from("notification_logs").select("appointment_id, status, notification_type").eq("notification_type", "appointment_confirmation").in("appointment_id", appointmentIds) : { data: [] },
    ]);

    const bMap = Object.fromEntries((barbers.data || []).map(b => [b.id, b.name]));
    const sMap = Object.fromEntries((services.data || []).map(s => [s.id, { name: s.name, duration: s.duration_minutes }]));
    const pMap = Object.fromEntries((profiles.data || []).map(p => [p.user_id, { name: p.full_name, phone: p.phone }]));
    const notifMap = new Set((notifLogs.data || []).filter(n => n.status === "sent").map(n => n.appointment_id));

    const mapped = data.map(a => ({
      id: a.id,
      appointment_date: a.appointment_date,
      appointment_time: a.appointment_time,
      status: a.status,
      barber_id: a.barber_id,
      barber_name: bMap[a.barber_id] || "—",
      service_name: sMap[a.service_id]?.name || "—",
      service_duration: sMap[a.service_id]?.duration || 30,
      client_name: a.guest_name || pMap[a.user_id]?.name || "—",
      client_phone: a.guest_phone || pMap[a.user_id]?.phone || null,
      guest_name: a.guest_name,
      guest_phone: a.guest_phone,
      notification_sent: notifMap.has(a.id),
    }));

    mapped.sort((a, b) => {
      if (a.status === "pending" && b.status !== "pending") return -1;
      if (a.status !== "pending" && b.status === "pending") return 1;
      if (a.appointment_date !== b.appointment_date) return b.appointment_date.localeCompare(a.appointment_date);
      return a.appointment_time.localeCompare(b.appointment_time);
    });

    setAppointments(mapped);
  };

  const handleConfirm = async (appointment: Appointment) => {
    setConfirmingId(appointment.id);
    try {
      await supabase.from("appointments").update({ status: "confirmed" }).eq("id", appointment.id);

      // Send confirmation via events system (barber WhatsApp)
      try {
        const { onBookingConfirmed } = await import("@/services/whatsapp");
        const result = await onBookingConfirmed(appointment.id);
        const confirmation = (result.results as Record<string, any>)?.confirmation;
        if (confirmation?.sent) {
          toast({ title: "Agendamento confirmado", description: "Notificação enviada ao cliente via WhatsApp ✅" });
        } else if (confirmation?.reason === "no_phone") {
          toast({ title: "Agendamento confirmado", description: "Cliente sem telefone cadastrado." });
        } else {
          toast({ title: "Agendamento confirmado" });
        }
      } catch {
        toast({ title: "Agendamento confirmado", description: "Não foi possível enviar a notificação WhatsApp." });
      }

      // Send client notification (WhatsApp + push) — fire and forget
      if (barbershopId) {
        notifyClientConfirmed({
          appointmentId: appointment.id,
          barbershopId,
          clientPhone: appointment.client_phone || null,
          clientName: appointment.client_name || "Cliente",
          serviceName: appointment.service_name || "",
          barberName: appointment.barber_name || "",
          appointmentDate: appointment.appointment_date,
          appointmentTime: appointment.appointment_time,
        }).catch(() => {});

        // Push notification to barber about confirmation
        const formattedDate = new Date(appointment.appointment_date + "T12:00:00").toLocaleDateString("pt-BR");
        supabase.functions.invoke("push-notifications", {
          body: {
            action: "send",
            barberId: appointment.barber_id,
            barbershopId,
            title: "✅ Agendamento confirmado",
            body: `${appointment.client_name} — ${appointment.service_name} em ${formattedDate} às ${appointment.appointment_time.slice(0, 5)}`,
          },
        }).catch(() => {});
      }

      fetchAppointments();
    } catch {
      toast({ title: "Erro ao confirmar", variant: "destructive" });
    } finally {
      setConfirmingId(null);
    }
  };

  const handleReject = async () => {
    if (!rejectingAppointment || !barbershopId) return;
    setRejectLoading(true);
    try {
      await supabase.from("appointments").update({
        status: "cancelled",
        notes: rejectReason || "Recusado pelo barbeiro",
        cancellation_notified: true,
      }).eq("id", rejectingAppointment.id);

      // Notify client of rejection via WhatsApp
      notifyClientRejected({
        appointmentId: rejectingAppointment.id,
        barbershopId,
        clientPhone: rejectingAppointment.client_phone || null,
        clientName: rejectingAppointment.client_name || "Cliente",
        serviceName: rejectingAppointment.service_name || "",
        barberName: rejectingAppointment.barber_name || "",
        appointmentDate: rejectingAppointment.appointment_date,
        appointmentTime: rejectingAppointment.appointment_time,
        reason: rejectReason || undefined,
      }).catch(() => {});

      // Log activity
      await supabase.from("activity_logs").insert({
        barbershop_id: barbershopId,
        entity_type: "appointment",
        entity_id: rejectingAppointment.id,
        action: "appointment_rejected",
        description: `Agendamento recusado. Motivo: ${rejectReason || "Não informado"}`,
      }).then(() => {});

      toast({ title: "Agendamento recusado", description: "O cliente foi notificado." });
      setRejectingAppointment(null);
      setRejectReason("");
      fetchAppointments();
    } catch {
      toast({ title: "Erro ao recusar", variant: "destructive" });
    } finally {
      setRejectLoading(false);
    }
  };

  const handleNotifyBarber = async (appointment: Appointment) => {
    setNotifyingId(appointment.id);
    try {
      const { whatsappService } = await import("@/services/whatsapp");
      const result = await whatsappService.notifyBarber({
        appointmentId: appointment.id,
        barberId: appointment.barber_id,
        clientName: appointment.client_name || "Cliente",
        serviceName: appointment.service_name || "",
        appointmentDate: appointment.appointment_date,
        appointmentTime: appointment.appointment_time,
      });

      if (result.success) {
        toast({ title: "Notificação enviada", description: "O profissional foi notificado via WhatsApp ✅" });
      } else if (result.reason === "no_phone") {
        toast({ title: "Sem telefone", description: "O profissional não possui telefone cadastrado.", variant: "destructive" });
      } else if (result.reason === "notifications_disabled") {
        toast({ title: "Notificações desativadas", description: "O profissional não habilitou receber notificações WhatsApp.", variant: "destructive" });
      }
    } catch {
      toast({ title: "Erro ao notificar", description: "Não foi possível enviar a notificação.", variant: "destructive" });
    } finally {
      setNotifyingId(null);
    }
  };

  const handleCancel = async (id: string) => {
    const appointment = appointments.find(a => a.id === id);
    await supabase.from("appointments").update({ status: "cancelled" }).eq("id", id);
    toast({ title: "Agendamento cancelado" });

    // Notify client of cancellation — fire and forget
    if (appointment && barbershopId) {
      notifyClientCancelled({
        appointmentId: id,
        barbershopId,
        clientPhone: appointment.client_phone || null,
        clientName: appointment.client_name || "Cliente",
        serviceName: appointment.service_name || "",
        appointmentDate: appointment.appointment_date,
        appointmentTime: appointment.appointment_time,
      }).catch(() => {});
    }

    fetchAppointments();
  };

  const handleComplete = async (id: string) => {
    await supabase.from("appointments").update({ status: "completed" }).eq("id", id);
    toast({ title: "Agendamento finalizado ✅" });
    fetchAppointments();
  };

  const handleDelete = async (id: string) => {
    await supabase.from("appointments").delete().eq("id", id);
    toast({ title: "Agendamento removido" });
    fetchAppointments();
  };

  const filtered = appointments.filter(a => {
    if (idFilter) return a.id === idFilter;
    if (statusFilter !== "all" && a.status !== statusFilter) return false;
    if (dateFilter && a.appointment_date !== dateFilter) return false;
    return true;
  });


  const pendingAppts = filtered.filter(a => a.status === "pending");
  const confirmedAppts = filtered.filter(a => a.status === "confirmed");
  const completedAppts = filtered.filter(a => a.status === "completed");
  const cancelledAppts = filtered.filter(a => a.status === "cancelled");
  const noShowAppts = filtered.filter(a => a.status === "no_show");

  const renderCard = (a: Appointment) => (
    <Card key={a.id} className="bg-card border-border">
      <CardContent className="py-4 space-y-3">
        <div>
          <p className="font-semibold">
            {new Date(a.appointment_date + "T00:00:00").toLocaleDateString("pt-BR")} às {a.appointment_time.slice(0, 5)}
          </p>
          <p className="text-sm text-muted-foreground">
            Cliente: {a.client_name}
          </p>
          <p className="text-sm text-muted-foreground">
            Barbeiro: {a.barber_name} · {a.service_name}
          </p>
          <p className="text-xs text-muted-foreground">
            <Smartphone size={12} className="inline mr-1" />{a.client_phone || "Sem telefone cadastrado"}
          </p>
          {a.status === "confirmed" && autoNotifEnabled && (
            a.notification_sent ? (
              <span className="flex items-center gap-1 text-xs text-primary mt-1">
                <CheckCheck size={14} />
                Notificação automática enviada
              </span>
            ) : (
              <span className="flex items-center gap-1 text-xs text-muted-foreground mt-1">
                <AlertCircle size={14} />
                Envio manual necessário
              </span>
            )
          )}
        </div>
        <div className="flex gap-2 flex-wrap">
          {a.status === "pending" && (
            <Button
              size="sm"
              onClick={() => handleConfirm(a)}
              disabled={confirmingId === a.id}
            >
              {confirmingId === a.id ? (
                <Loader2 size={14} className="mr-1 animate-spin" />
              ) : (
                <CheckCircle size={14} className="mr-1" />
              )}
              Confirmar
            </Button>
          )}
          {a.status === "pending" && (
            <Button
              size="sm"
              variant="outline"
              className="text-destructive border-destructive/30 hover:bg-destructive/10"
              onClick={() => { setRejectingAppointment(a); setRejectReason(""); }}
            >
              <XCircle size={14} className="mr-1" />
              Recusar
            </Button>
          )}
          {a.status === "confirmed" && (
            <Button
              size="sm"
              variant="outline"
              className="text-green-500 border-green-500/30 hover:bg-green-500/10"
              onClick={() => handleComplete(a.id)}
            >
              <CheckSquare size={14} className="mr-1" />
              Finalizar
            </Button>
          )}
          {a.status === "confirmed" && a.client_phone && (
            <Button
              size="sm"
              variant="outline"
              className="text-green-600 border-green-600/30 hover:bg-green-600/10"
              onClick={() => {
                const phone = a.client_phone!.replace(/\D/g, "");
                const formattedDate = new Date(a.appointment_date + "T00:00:00").toLocaleDateString("pt-BR");
                const time = a.appointment_time.slice(0, 5);
                const message = `Olá ${a.client_name}, seu horário para ${a.service_name} no dia ${formattedDate} às ${time} foi confirmado ✅`;
                const url = `https://wa.me/55${phone}?text=${encodeURIComponent(message)}`;
                window.open(url, "_blank");
              }}
            >
              <MessageCircle size={14} className="mr-1" />
              WhatsApp
            </Button>
          )}
          {a.status === "confirmed" && !a.client_phone && (
            <span className="text-xs text-muted-foreground italic">Sem telefone</span>
          )}
          {a.status !== "completed" && a.status !== "cancelled" && a.status !== "no_show" && (
            <Button
              size="sm"
              variant="outline"
              onClick={() => handleNotifyBarber(a)}
              disabled={notifyingId === a.id}
            >
              {notifyingId === a.id ? (
                <Loader2 size={14} className="mr-1 animate-spin" />
              ) : (
                <Bell size={14} className="mr-1" />
              )}
              Notificar
            </Button>
          )}
          {a.status !== "cancelled" && a.status !== "completed" && a.status !== "no_show" && (
            <Button size="sm" variant="outline" onClick={() => handleCancel(a.id)}>Cancelar</Button>
          )}
          <Button size="icon" variant="ghost" className="text-destructive" onClick={() => handleDelete(a.id)}><Trash2 size={16} /></Button>
        </div>
      </CardContent>
    </Card>
  );

  const SectionHeader = ({ icon, title, count, color }: { icon: React.ReactNode; title: string; count: number; color: string }) => (
    <div className={`flex items-center gap-2 pt-4 pb-2 border-b border-border`}>
      {icon}
      <h2 className={`text-lg font-bold ${color}`}>{title}</h2>
      <span className="text-xs bg-muted px-2 py-0.5 rounded-full text-muted-foreground">{count}</span>
    </div>
  );

  const statusOptions = [
    { value: "all", label: "Todos", count: appointments.length },
    { value: "pending", label: "Pendentes", count: appointments.filter(a => a.status === "pending").length },
    { value: "confirmed", label: "Confirmados", count: appointments.filter(a => a.status === "confirmed").length },
    { value: "completed", label: "Finalizados", count: appointments.filter(a => a.status === "completed").length },
    { value: "no_show", label: "Ausentes", count: appointments.filter(a => a.status === "no_show").length },
    { value: "cancelled", label: "Cancelados", count: appointments.filter(a => a.status === "cancelled").length },
  ];

  return (
    <>
    <div className="space-y-6">
      <div className="flex items-center gap-2">
        <CalendarDays size={24} className="text-primary" />
        <h1 className="text-2xl font-bold">Agendamentos</h1>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="flex items-center gap-2">
          <Filter size={16} className="text-muted-foreground" />
          <span className="text-sm text-muted-foreground">Filtros:</span>
        </div>
        <div className="flex flex-wrap gap-2">
          {statusOptions.map(opt => (
            <button
              key={opt.value}
              onClick={() => { if (idFilter) { setSearchParams({}); } setStatusFilter(opt.value); }}
              className={`text-xs px-3 py-1.5 rounded-full font-medium transition-colors ${
                statusFilter === opt.value
                  ? "bg-primary text-primary-foreground"
                  : "bg-muted text-muted-foreground hover:bg-muted/80"
              }`}
            >
              {opt.label} ({opt.count})
            </button>
          ))}
        </div>
        <input
          type="date"
          value={dateFilter}
          onChange={e => { if (idFilter) { setSearchParams({}); } setDateFilter(e.target.value); }}
          className="text-sm px-3 py-1.5 rounded-lg border border-border bg-card text-foreground"
        />
        {dateFilter && (
          <button
            onClick={() => setDateFilter("")}
            className="text-xs text-muted-foreground hover:text-foreground underline"
          >
            Limpar data
          </button>
        )}
      </div>

      {filtered.length === 0 && (
        <div className="text-center py-12 space-y-2">
          <AlertCircle size={40} className="mx-auto text-muted-foreground/50" />
          <p className="text-muted-foreground font-medium">
            {statusFilter === "all"
              ? "Nenhum agendamento encontrado."
              : `Nenhum agendamento ${statusOptions.find(o => o.value === statusFilter)?.label.toLowerCase() || ""} encontrado.`}
          </p>
          {statusFilter !== "all" && (
            <button
              onClick={() => setStatusFilter("all")}
              className="text-sm text-primary hover:underline"
            >
              Ver todos os agendamentos
            </button>
          )}
        </div>
      )}

      {pendingAppts.length > 0 && (
        <div>
          <SectionHeader icon={<AlertCircle size={18} className="text-yellow-500" />} title="Pendentes" count={pendingAppts.length} color="text-yellow-500" />
          <div className="grid gap-3 mt-3">{pendingAppts.map(renderCard)}</div>
        </div>
      )}

      {confirmedAppts.length > 0 && (
        <div>
          <SectionHeader icon={<CheckCircle size={18} className="text-primary" />} title="Confirmados" count={confirmedAppts.length} color="text-primary" />
          <div className="grid gap-3 mt-3">{confirmedAppts.map(renderCard)}</div>
        </div>
      )}

      {completedAppts.length > 0 && (
        <div>
          <SectionHeader icon={<CheckSquare size={18} className="text-green-500" />} title="Finalizados" count={completedAppts.length} color="text-green-500" />
          <div className="grid gap-3 mt-3">{completedAppts.map(renderCard)}</div>
        </div>
      )}

      {noShowAppts.length > 0 && (
        <div>
          <SectionHeader icon={<AlertCircle size={18} className="text-orange-600 dark:text-orange-400" />} title="Ausentes" count={noShowAppts.length} color="text-orange-600 dark:text-orange-400" />
          <div className="grid gap-3 mt-3">{noShowAppts.map(renderCard)}</div>
        </div>
      )}

      {cancelledAppts.length > 0 && (
        <div>
          <SectionHeader icon={<Trash2 size={18} className="text-destructive" />} title="Cancelados" count={cancelledAppts.length} color="text-destructive" />
          <div className="grid gap-3 mt-3">{cancelledAppts.map(renderCard)}</div>
        </div>
      )}
    </div>

    {/* Rejection reason dialog */}
    <Dialog open={!!rejectingAppointment} onOpenChange={(open) => !open && setRejectingAppointment(null)}>
      <DialogContent className="bg-card border-border sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <XCircle size={20} className="text-destructive" />
            Recusar Agendamento
          </DialogTitle>
        </DialogHeader>
        {rejectingAppointment && (
          <div className="space-y-4">
            <div className="bg-secondary/50 rounded-lg p-3 text-sm">
              <p><strong>{rejectingAppointment.client_name}</strong></p>
              <p className="text-muted-foreground">
                {rejectingAppointment.service_name} · {rejectingAppointment.barber_name}
              </p>
              <p className="text-muted-foreground">
                {new Date(rejectingAppointment.appointment_date + "T00:00:00").toLocaleDateString("pt-BR")} às {rejectingAppointment.appointment_time.slice(0, 5)}
              </p>
            </div>
            <div>
              <label className="text-sm font-medium mb-1 block">Motivo da recusa (opcional)</label>
              <Input
                value={rejectReason}
                onChange={(e) => setRejectReason(e.target.value)}
                placeholder="Ex: Horário indisponível, barbeiro ausente..."
              />
            </div>
            <div className="flex gap-2 justify-end">
              <Button variant="outline" onClick={() => setRejectingAppointment(null)}>Cancelar</Button>
              <Button
                variant="destructive"
                onClick={handleReject}
                disabled={rejectLoading}
              >
                {rejectLoading ? <Loader2 size={14} className="mr-1 animate-spin" /> : <XCircle size={14} className="mr-1" />}
                Confirmar Recusa
              </Button>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
    </>
  );
};

export default AdminAppointmentsPage;
