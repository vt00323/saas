import { useState, useEffect, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";
import { onBookingCancelled } from "@/services/whatsapp/events";
import {
  ChevronLeft, LogOut, CalendarDays, MessageCircle,
  ChevronDown, CreditCard, CheckCircle, Clock, XCircle, AlertCircle,
  RefreshCw, Filter
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import RescheduleModal from "@/components/schedule/RescheduleModal";

type AppointmentRow = {
  id: string;
  appointment_date: string;
  appointment_time: string;
  status: string;
  notes: string | null;
  barbers: { name: string } | null;
  services: { name: string; price: number } | null;
  barber_id: string;
  barbershop_id: string;
  reschedule_count: number;
};

type PedidoInfo = {
  id: string;
  status: string;
  payment_method: string;
  amount: number;
  paid_at: string | null;
};

const statusLabel: Record<string, string> = {
  confirmed: "Confirmado",
  cancelled: "Cancelado",
  pending: "Pendente",
  no_show: "Ausente",
  completed: "Concluído",
};

const statusStyle: Record<string, string> = {
  confirmed: "bg-primary/10 text-primary",
  cancelled: "bg-destructive/10 text-destructive",
  pending: "bg-muted text-muted-foreground",
  no_show: "bg-amber-500/10 text-amber-500",
  completed: "bg-green-500/10 text-green-600 dark:text-green-400",
};

const MyAppointmentsPage = () => {
  const { user, loading: authLoading, signOut } = useAuth();
  const navigate = useNavigate();
  const { toast } = useToast();
  const [appointments, setAppointments] = useState<AppointmentRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [shopWhatsapp, setShopWhatsapp] = useState<string | null>(null);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [pedidosMap, setPedidosMap] = useState<Record<string, PedidoInfo>>({});
  const [cancellingId, setCancellingId] = useState<string | null>(null);
  const [allowCancellation, setAllowCancellation] = useState(true);
  const [cancellationMinHours, setCancellationMinHours] = useState(2);
  const [statusFilter, setStatusFilter] = useState("all");
  const [rescheduleTarget, setRescheduleTarget] = useState<AppointmentRow | null>(null);

  useEffect(() => {
    if (!authLoading && !user) navigate("/login");
  }, [user, authLoading, navigate]);

  const fetchAppointments = async () => {
    if (!user) return;
    const { data } = await supabase
      .from("appointments")
      .select("id, appointment_date, appointment_time, status, notes, barber_id, barbershop_id, reschedule_count, barbers(name), services(name, price)")
      .eq("user_id", user.id)
      .order("appointment_date", { ascending: false });
    if (data) {
      const rows = data as unknown as AppointmentRow[];
      setAppointments(rows);

      const ids = rows.map(r => r.id);
      if (ids.length > 0) {
        const { data: pedidos } = await supabase
          .from("pedidos")
          .select("id, appointment_id, status, payment_method, amount, paid_at")
          .in("appointment_id", ids);
        if (pedidos) {
          const map: Record<string, PedidoInfo> = {};
          pedidos.forEach((p: any) => {
            if (p.appointment_id) map[p.appointment_id] = p;
          });
          setPedidosMap(map);
        }
      }
    }
    setLoading(false);
  };

  useEffect(() => {
    if (user) fetchAppointments();
    const fetchShopConfig = async () => {
      const slug = localStorage.getItem("tenant_slug");
      if (!slug) return;
      const { data: shopRaw } = await supabase.rpc("get_public_barbershop" as any, { _slug: slug });
      const shop = shopRaw as any;
      if (shop) {
        setAllowCancellation(shop.allow_client_cancellation ?? true);
        setCancellationMinHours(shop.cancellation_min_hours ?? 2);
      }
      if (shop) {
        const { data: settings } = await supabase
          .from("barbershop_settings")
          .select("whatsapp")
          .eq("barbershop_id", shop.id)
          .maybeSingle();
        if (settings?.whatsapp) setShopWhatsapp(settings.whatsapp);
      }
    };
    fetchShopConfig();
  }, [user]);

  const handleContact = (a: AppointmentRow) => {
    const phone = shopWhatsapp?.replace(/\D/g, "") || "";
    const date = new Date(a.appointment_date + "T12:00:00").toLocaleDateString("pt-BR");
    const time = a.appointment_time.slice(0, 5);
    const msg = `Olá! Gostaria de falar sobre meu agendamento de *${a.services?.name}* no dia *${date}* às *${time}* com *${a.barbers?.name}*.`;
    window.open(`https://wa.me/55${phone}?text=${encodeURIComponent(msg)}`, "_blank");
  };

  const counts = useMemo(() => {
    const c: Record<string, number> = { confirmed: 0, pending: 0, completed: 0, cancelled: 0, no_show: 0 };
    appointments.forEach(a => { c[a.status] = (c[a.status] || 0) + 1; });
    return c;
  }, [appointments]);

  const now = new Date();
  const todayStr = now.toISOString().split("T")[0];

  const filtered = useMemo(() => {
    let list = appointments;
    if (statusFilter !== "all") {
      list = list.filter(a => a.status === statusFilter);
    }
    return list;
  }, [appointments, statusFilter]);

  const futureAppts = filtered.filter(a => a.appointment_date >= todayStr && a.status !== "cancelled" && a.status !== "completed" && a.status !== "no_show");
  const pastAppts = filtered.filter(a => a.appointment_date < todayStr || a.status === "cancelled" || a.status === "completed" || a.status === "no_show");

  const canReschedule = (a: AppointmentRow) => {
    if (a.status !== "confirmed" && a.status !== "pending") return false;
    if ((a.reschedule_count ?? 0) >= 2) return false;
    const apptDT = new Date(`${a.appointment_date}T${a.appointment_time}`);
    const hoursUntil = (apptDT.getTime() - now.getTime()) / (1000 * 60 * 60);
    return hoursUntil > 1;
  };

  if (authLoading || loading) {
    return (
      <div className="min-h-screen bg-background">
        <div className="max-w-2xl mx-auto px-6 py-10 space-y-4">
          <Skeleton className="h-10 w-64" />
          <div className="grid grid-cols-3 sm:grid-cols-5 gap-2">
            {[1,2,3,4,5].map(i => <Skeleton key={i} className="h-16" />)}
          </div>
          {[1,2,3].map(i => <Skeleton key={i} className="h-28 rounded-xl" />)}
        </div>
      </div>
    );
  }

  const filterOptions = [
    { value: "all", label: "Todos" },
    { value: "pending", label: "Pendentes" },
    { value: "confirmed", label: "Confirmados" },
    { value: "completed", label: "Concluídos" },
    { value: "cancelled", label: "Cancelados" },
  ];

  const renderCard = (a: AppointmentRow, i: number) => {
    const pedido = pedidosMap[a.id];
    const isExpanded = expandedId === a.id;

    return (
      <motion.div
        key={a.id}
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: i * 0.05, type: "spring", stiffness: 300, damping: 24 }}
        whileHover={{ y: -2, scale: 1.01 }}
        whileTap={{ scale: 0.99 }}
        className={`bg-card border rounded-2xl overflow-hidden cursor-pointer transition-all duration-200 ${a.status === "cancelled" ? "border-destructive/30 opacity-60" : "border-border hover:border-primary/30 hover:shadow-gold/5"}`}
        onClick={() => setExpandedId(isExpanded ? null : a.id)}
      >
        <div className="p-5">
          <div className="flex justify-between items-start">
            <div className="flex gap-3">
              <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                a.status === "confirmed" ? "bg-primary/10" :
                a.status === "completed" ? "bg-green-500/10" :
                a.status === "cancelled" ? "bg-destructive/10" :
                "bg-muted"
              }`}>
                {a.status === "confirmed" ? <CheckCircle size={18} className="text-primary" /> :
                 a.status === "completed" ? <CheckCircle size={18} className="text-green-500" /> :
                 a.status === "cancelled" ? <XCircle size={18} className="text-destructive" /> :
                 <Clock size={18} className="text-muted-foreground" />}
              </div>
              <div>
                <p className="font-bold">{a.services?.name}</p>
                <p className="text-sm text-muted-foreground">com {a.barbers?.name}</p>
                <p className="text-sm text-muted-foreground mt-1">
                  {new Date(a.appointment_date + "T12:00:00").toLocaleDateString("pt-BR")} às {a.appointment_time.slice(0, 5)}
                </p>
                <p className="text-sm font-semibold text-primary mt-1">R$ {Number(a.services?.price || 0).toFixed(2)}</p>
              </div>
            </div>
            <div className="flex flex-col items-end gap-2">
              <span className={`text-xs px-2.5 py-1 rounded-full font-medium ${statusStyle[a.status] || "bg-muted text-muted-foreground"}`}>
                {statusLabel[a.status] || a.status}
              </span>
              <ChevronDown size={14} className={`text-muted-foreground transition-transform duration-200 ${isExpanded ? "rotate-180" : ""}`} />
            </div>
          </div>
        </div>

        <AnimatePresence>
          {isExpanded && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: "auto", opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="overflow-hidden"
              onClick={e => e.stopPropagation()}
            >
              <div className="border-t border-border px-5 py-4 space-y-3">
                {/* Payment info */}
                <div>
                  <p className="text-xs font-semibold text-muted-foreground uppercase mb-2">Pagamento</p>
                  {pedido ? (
                    <div className="space-y-1.5">
                      <div className="flex items-center gap-2 text-sm">
                        <CreditCard size={14} className="text-muted-foreground" />
                        <span className="capitalize">{pedido.payment_method}</span>
                      </div>
                      <div className="flex items-center gap-2 text-sm">
                        <span className="text-muted-foreground">Status:</span>
                        <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${
                          pedido.status === "pago" ? "bg-green-500/10 text-green-600 dark:text-green-400" :
                          pedido.status === "pendente" ? "bg-amber-500/10 text-amber-500" :
                          "bg-destructive/10 text-destructive"
                        }`}>
                          {pedido.status === "pago" ? "Pago" : pedido.status === "pendente" ? "Pendente" : pedido.status.charAt(0).toUpperCase() + pedido.status.slice(1)}
                        </span>
                      </div>
                      {pedido.paid_at && (
                        <p className="text-xs text-muted-foreground">
                          Pago em {new Date(pedido.paid_at).toLocaleDateString("pt-BR")}
                        </p>
                      )}
                    </div>
                  ) : (
                    <p className="text-sm text-muted-foreground">Nenhum pagamento registrado</p>
                  )}
                </div>

                {/* Notes */}
                {a.notes && (
                  <div>
                    <p className="text-xs font-semibold text-muted-foreground uppercase mb-1">Observações</p>
                    <p className="text-sm text-muted-foreground">{a.notes}</p>
                  </div>
                )}

                {/* Reschedule button */}
                {canReschedule(a) && (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setRescheduleTarget(a)}
                    className="gap-1.5"
                  >
                    <RefreshCw size={14} />
                    Reagendar ({2 - (a.reschedule_count ?? 0)} restante{2 - (a.reschedule_count ?? 0) !== 1 ? "s" : ""})
                  </Button>
                )}

                {/* Cancel button with smart rules */}
                {(() => {
                  if (a.status !== "confirmed" && a.status !== "pending") return null;
                  if (a.appointment_date < todayStr) return null;

                  if (!allowCancellation) {
                    return (
                      <p className="text-xs text-muted-foreground italic">
                        Cancelamento não disponível. Entre em contato com a barbearia.
                      </p>
                    );
                  }

                  const appointmentDateTime = new Date(`${a.appointment_date}T${a.appointment_time}`);
                  const hoursUntil = (appointmentDateTime.getTime() - now.getTime()) / (1000 * 60 * 60);

                  if (hoursUntil <= 0) return null;

                  if (hoursUntil < cancellationMinHours) {
                    return (
                      <p className="text-xs text-amber-600 dark:text-amber-400 italic">
                        Cancelamento indisponível (menos de {cancellationMinHours}h para o horário)
                      </p>
                    );
                  }

                  return (
                    <Button
                      variant="destructive"
                      size="sm"
                      disabled={cancellingId === a.id}
                      onClick={async (e) => {
                        e.stopPropagation();
                        if (cancellingId) return;
                        setCancellingId(a.id);
                        try {
                          const { data, error } = await supabase.rpc("cancel_appointment_secure" as any, {
                            _appointment_id: a.id,
                          });
                          if (error) {
                            toast({ title: "Erro ao cancelar", description: error.message, variant: "destructive" });
                          } else {
                            toast({ title: "Agendamento cancelado com sucesso" });
                            const result = data as any;
                            if (result?.barber_id && result?.barbershop_id) {
                              onBookingCancelled({
                                barbershopId: result.barbershop_id,
                                barberId: result.barber_id,
                                clientName: user?.user_metadata?.full_name || "Cliente",
                                serviceName: a.services?.name || "",
                                appointmentDate: a.appointment_date,
                                appointmentTime: a.appointment_time.slice(0, 5),
                                appointmentId: a.id,
                              });
                            }
                            fetchAppointments();
                          }
                        } catch (err) {
                          toast({ title: "Erro inesperado", description: "Tente novamente.", variant: "destructive" });
                        } finally {
                          setCancellingId(null);
                        }
                      }}
                      className="gap-1.5"
                    >
                      <XCircle size={14} />
                      {cancellingId === a.id ? "Cancelando..." : "Cancelar agendamento"}
                    </Button>
                  );
                })()}

                {/* Contact button */}
                {(a.status === "confirmed" || a.status === "pending") && shopWhatsapp && (
                  <button onClick={() => handleContact(a)} className="text-xs text-primary hover:underline flex items-center gap-1 pt-1">
                    <MessageCircle size={12} /> Entrar em contato via WhatsApp
                  </button>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>
    );
  };

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b border-border px-6 py-4 flex items-center justify-between">
        <button onClick={() => {
          const s = localStorage.getItem("tenant_slug");
          navigate(s ? `/${s}` : "/selecionar-barbearia");
        }} className="flex items-center gap-2 text-muted-foreground hover:text-foreground transition-colors">
          <ChevronLeft size={20} />
          <span className="text-xl font-extrabold text-gradient-gold">Barber Foundry</span>
        </button>
        <div className="flex items-center gap-4">
          <button onClick={async () => { await signOut(); const s = localStorage.getItem("tenant_slug"); window.location.href = s ? `/${s}` : "/"; }} className="text-muted-foreground hover:text-foreground"><LogOut size={18} /></button>
        </div>
      </header>

      <div className="max-w-2xl mx-auto px-6 py-10">
        <div className="flex items-center justify-between mb-6">
          <motion.h1
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ type: "spring", stiffness: 300, damping: 24 }}
            className="text-3xl font-extrabold"
          >
            Meus <span className="text-gradient-gold">Agendamentos</span>
          </motion.h1>
          <Button onClick={() => {
            const s = localStorage.getItem("tenant_slug");
            navigate(s ? `/${s}/agendar` : "/selecionar-barbearia");
          }} className="bg-gradient-gold text-primary-foreground hover:opacity-90">
            + Novo
          </Button>
        </div>

        {/* Status counters */}
        {appointments.length > 0 && (
          <div className="grid grid-cols-3 sm:grid-cols-5 gap-2 mb-4">
            {[
              { key: "pending", icon: Clock, label: "Pendentes" },
              { key: "confirmed", icon: CheckCircle, label: "Confirmados" },
              { key: "completed", icon: CheckCircle, label: "Concluídos" },
              { key: "cancelled", icon: XCircle, label: "Cancelados" },
              { key: "no_show", icon: AlertCircle, label: "Ausentes" },
            ].map(({ key, icon: Icon, label }) => (
              <div key={key} className={`rounded-lg p-2.5 text-center ${statusStyle[key]}`}>
                <Icon size={16} className="mx-auto mb-1" />
                <p className="text-lg font-bold leading-none">{counts[key] || 0}</p>
                <p className="text-[10px] mt-0.5 opacity-80">{label}</p>
              </div>
            ))}
          </div>
        )}

        {/* Filters */}
        {appointments.length > 0 && (
          <div className="flex items-center gap-2 mb-6 overflow-x-auto pb-1">
            <Filter size={14} className="text-muted-foreground shrink-0" />
            {filterOptions.map(opt => (
              <button
                key={opt.value}
                onClick={() => setStatusFilter(opt.value)}
                className={`text-xs px-3 py-1.5 rounded-full font-medium whitespace-nowrap transition-colors ${
                  statusFilter === opt.value
                    ? "bg-primary text-primary-foreground"
                    : "bg-muted text-muted-foreground hover:bg-muted/80"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        )}

        {appointments.length === 0 ? (
          <div className="text-center py-20">
            <CalendarDays size={48} className="mx-auto text-muted-foreground mb-4" />
            <p className="text-muted-foreground">Nenhum agendamento ainda.</p>
            <Button onClick={() => {
              const s = localStorage.getItem("tenant_slug");
              navigate(s ? `/${s}/agendar` : "/selecionar-barbearia");
            }} className="mt-4 bg-gradient-gold text-primary-foreground hover:opacity-90">
              Agendar agora
            </Button>
          </div>
        ) : (
          <div className="space-y-6">
            {/* Future appointments */}
            {futureAppts.length > 0 && (
              <div>
                <h2 className="text-sm font-semibold text-muted-foreground uppercase mb-3 flex items-center gap-1.5">
                  <CalendarDays size={14} /> Próximos Agendamentos
                </h2>
                <div className="space-y-3">
                  {futureAppts.map((a, i) => renderCard(a, i))}
                </div>
              </div>
            )}

            {/* Past appointments */}
            {pastAppts.length > 0 && (
              <div>
                <h2 className="text-sm font-semibold text-muted-foreground uppercase mb-3 flex items-center gap-1.5">
                  <Clock size={14} /> Histórico
                </h2>
                <div className="space-y-3">
                  {pastAppts.map((a, i) => renderCard(a, i))}
                </div>
              </div>
            )}

            {filtered.length === 0 && (
              <div className="text-center py-12">
                <p className="text-muted-foreground">Nenhum agendamento com esse filtro.</p>
                <button onClick={() => setStatusFilter("all")} className="text-sm text-primary hover:underline mt-2">
                  Ver todos
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Reschedule Modal */}
      {rescheduleTarget && user && (
        <RescheduleModal
          open={!!rescheduleTarget}
          onClose={() => setRescheduleTarget(null)}
          appointmentId={rescheduleTarget.id}
          barberId={rescheduleTarget.barber_id}
          barbershopId={rescheduleTarget.barbershop_id}
          userId={user.id}
          currentDate={rescheduleTarget.appointment_date}
          currentTime={rescheduleTarget.appointment_time}
          serviceName={rescheduleTarget.services?.name || "Serviço"}
          barberName={rescheduleTarget.barbers?.name || "Barbeiro"}
          onSuccess={fetchAppointments}
        />
      )}
    </div>
  );
};

export default MyAppointmentsPage;
