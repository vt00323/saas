import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useTenant } from "@/contexts/TenantContext";
import { CalendarDays, XCircle, Clock, User, Scissors, Phone, Users, ChevronLeft, ChevronRight } from "lucide-react";
import { format, addDays, startOfWeek, isSameDay } from "date-fns";
import { ptBR } from "date-fns/locale";
import { useNavigate } from "react-router-dom";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";

type Barber = { id: string; name: string };
type Appointment = {
  id: string;
  appointment_date: string;
  appointment_time: string;
  status: string;
  barber_id: string;
  barber_name?: string;
  service_name?: string;
  client_name?: string;
  client_phone?: string;
};

const AGENDA_LIMIT = 5;

const DAY_LABELS = ["DOM", "SEG", "TER", "QUA", "QUI", "SEX", "SÁB"];

const AgendaSection = () => {
  const navigate = useNavigate();
  const { barbershopId } = useTenant();
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [barbers, setBarbers] = useState<Barber[]>([]);
  const [selectedBarber, setSelectedBarber] = useState<string>("all");
  const [tab, setTab] = useState<"hoje" | "futuros" | "encerrados" | "todos">("hoje");
  const [selectedAppointment, setSelectedAppointment] = useState<Appointment | null>(null);

  // Week selector state
  const [selectedDate, setSelectedDate] = useState(new Date());
  const [weekStart, setWeekStart] = useState(() => startOfWeek(new Date(), { weekStartsOn: 1 }));

  const weekDays = Array.from({ length: 7 }, (_, i) => addDays(weekStart, i));

  const todayStr = format(selectedDate, "yyyy-MM-dd");

  useEffect(() => {
    if (!barbershopId) return;
    supabase.from("barbers").select("id, name").eq("is_active", true).eq("barbershop_id", barbershopId).order("name").then(({ data }) => {
      if (data) setBarbers(data);
    });
  }, [barbershopId]);

  useEffect(() => {
    if (!barbershopId) return;
    const fetchAppointments = async () => {
      let query = supabase
        .from("appointments")
        .select("id, appointment_date, appointment_time, status, barber_id, service_id, user_id, guest_name, guest_phone")
        .eq("barbershop_id", barbershopId);

      if (tab === "hoje") {
        query = query.eq("appointment_date", todayStr);
      } else if (tab === "futuros") {
        query = query.gt("appointment_date", todayStr);
      } else if (tab === "encerrados") {
        query = query.in("status", ["completed", "cancelled", "no_show"]);
      }

      query = query.order("appointment_date").order("appointment_time");

      if (selectedBarber !== "all") {
        query = query.eq("barber_id", selectedBarber);
      }
      const { data } = await query;

      if (!data || data.length === 0) { setAppointments([]); return; }

      const barberIds = [...new Set(data.map(a => a.barber_id))];
      const serviceIds = [...new Set(data.map(a => a.service_id))];
      const userIds = [...new Set(data.filter(a => a.user_id).map(a => a.user_id))];

      const [barbersRes, services, profiles] = await Promise.all([
        barberIds.length ? supabase.from("barbers").select("id, name").in("id", barberIds) : { data: [] },
        serviceIds.length ? supabase.from("services").select("id, name").in("id", serviceIds) : { data: [] },
        userIds.length ? supabase.from("profiles").select("user_id, full_name, phone").in("user_id", userIds) : { data: [] },
      ]);

      const bMap = Object.fromEntries((barbersRes.data || []).map(b => [b.id, b.name]));
      const sMap = Object.fromEntries((services.data || []).map(s => [s.id, s.name]));
      const pMap = Object.fromEntries((profiles.data || []).map(p => [p.user_id, { name: p.full_name, phone: p.phone }]));

      setAppointments(data.map(a => ({
        ...a,
        barber_name: bMap[a.barber_id] || "—",
        service_name: sMap[a.service_id] || "—",
        client_name: a.guest_name || pMap[a.user_id]?.name || "—",
        client_phone: a.guest_phone || pMap[a.user_id]?.phone || null,
      })));
    };
    fetchAppointments();
  }, [tab, selectedBarber, todayStr, barbershopId]);

  const filteredAppointments = tab === "hoje"
    ? [...appointments].sort((a, b) => {
        const aPending = a.status === "pending" ? 0 : 1;
        const bPending = b.status === "pending" ? 0 : 1;
        if (aPending !== bPending) return aPending - bPending;
        return a.appointment_time.localeCompare(b.appointment_time);
      })
    : appointments;
  const [showAll, setShowAll] = useState(false);
  const displayedAppointments = showAll ? filteredAppointments : filteredAppointments.slice(0, AGENDA_LIMIT);
  const hasMore = filteredAppointments.length > AGENDA_LIMIT;

  const statusLabel = (status: string) => {
    if (status === "confirmed") return "Confirmado";
    if (status === "cancelled") return "Cancelado";
    if (status === "completed") return "Finalizado";
    if (status === "pending") return "Pendente";
    if (status === "no_show") return "Ausente";
    return status;
  };

  const statusClass = (status: string) => {
    if (status === "confirmed") return "bg-blue-500/20 text-blue-700 dark:text-blue-400 border border-blue-500/30";
    if (status === "cancelled") return "bg-red-500/20 text-red-700 dark:text-red-400 border border-red-500/30";
    if (status === "completed") return "bg-emerald-500/20 text-emerald-700 dark:text-emerald-400 border border-emerald-500/30";
    if (status === "no_show") return "bg-amber-500/20 text-amber-700 dark:text-amber-400 border border-amber-500/30";
    return "bg-orange-500/20 text-orange-700 dark:text-orange-400 border border-orange-500/30";
  };

  return (
    <>
      <div className="bg-card rounded-xl border border-border">
        {/* Header */}
        <div className="flex items-center gap-2 p-5 pb-0">
          <CalendarDays size={20} className="text-primary" />
          <h2 className="text-lg font-bold text-primary">Agenda</h2>
        </div>

        <div className="p-5 pt-4 border-b border-border">
          <p className="text-base font-bold mb-4">
            {format(selectedDate, "d 'de' MMMM 'de' yyyy", { locale: ptBR })}
          </p>

          {/* Week day selector */}
          <div className="flex items-center gap-1 mb-4">
            <button
              onClick={() => setWeekStart(addDays(weekStart, -7))}
              aria-label="Semana anterior"
              className="p-1.5 rounded-lg text-muted-foreground hover:text-foreground hover:bg-secondary/50 transition-colors"
            >
              <ChevronLeft size={18} />
            </button>
            <div className="flex-1 min-w-0 flex justify-between gap-1">
              {weekDays.map((day) => {
                const isSelected = isSameDay(day, selectedDate);
                const isToday = isSameDay(day, new Date());
                return (
                  <button
                    key={day.toISOString()}
                    onClick={() => setSelectedDate(day)}
                    aria-label={format(day, "EEEE, d 'de' MMMM", { locale: ptBR })}
                    aria-pressed={isSelected}
                    className={`flex-1 min-w-0 flex flex-col items-center gap-0.5 px-1 py-2 rounded-lg text-xs font-medium transition-colors ${
                      isSelected
                        ? "bg-primary/15 text-primary"
                        : isToday
                        ? "text-primary"
                        : "text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    <span className="text-[10px]">{DAY_LABELS[day.getDay()]}</span>
                    <span className="text-sm font-bold">{format(day, "d")}</span>
                  </button>
                );
              })}
            </div>
            <button
              onClick={() => setWeekStart(addDays(weekStart, 7))}
              aria-label="Próxima semana"
              className="p-1.5 rounded-lg text-muted-foreground hover:text-foreground hover:bg-secondary/50 transition-colors"
            >
              <ChevronRight size={18} />
            </button>
          </div>

          {/* Barber filter */}
          <div className="flex flex-wrap gap-2" aria-label="Filtrar por profissional">
            {[{ id: "all", name: "Todos profissionais" }, ...barbers].map(b => (
              <button key={b.id} onClick={() => setSelectedBarber(b.id)} aria-pressed={selectedBarber === b.id}
                className={`rounded-lg border px-3 py-1.5 text-xs transition-colors ${selectedBarber === b.id ? "border-primary/30 bg-primary/10 text-primary" : "border-border text-muted-foreground hover:bg-secondary"}`}>
                {b.name}
              </button>
            ))}
          </div>
        </div>

        {/* Tabs */}
        <div className="flex border-b border-border">
          {([
            { key: "hoje", label: "Hoje" },
            { key: "futuros", label: "Futuros" },
            { key: "encerrados", label: "Encerrados" },
            { key: "todos", label: "Todos" },
          ] as const).map(t => (
            <button
              key={t.key}
              onClick={() => setTab(t.key)}
              aria-pressed={tab === t.key}
              className={`flex-1 min-w-0 flex items-center justify-center gap-1.5 py-3 text-xs font-medium border-b-2 transition-colors ${
                tab === t.key
                  ? "text-primary border-primary bg-primary/5"
                  : "border-transparent text-muted-foreground hover:text-foreground"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* Appointments list */}
        <div className="p-5">
          {filteredAppointments.length === 0 ? (
            <div className="text-center py-10 bg-secondary/20 rounded-xl">
              <Clock size={32} className="mx-auto mb-3 text-muted-foreground/40" />
              <p className="text-sm text-muted-foreground">
                Nenhum agendamento encontrado<br />para esta data
              </p>
            </div>
          ) : (
            <div className="space-y-2">
              {displayedAppointments.map((a) => (
                <button
                  key={a.id}
                  onClick={() => setSelectedAppointment(a)}
                  className="w-full text-left flex items-center justify-between gap-3 p-3 rounded-lg bg-secondary/30 border border-border hover:border-primary/40 hover:bg-primary/5 transition-colors cursor-pointer"
                >
                  <div className="min-w-0 break-words">
                    <p className="font-semibold text-sm">
                      {tab !== "hoje" && (
                        <span className="text-muted-foreground font-normal">{new Date(a.appointment_date + "T00:00:00").toLocaleDateString("pt-BR")} · </span>
                      )}
                      {a.appointment_time.slice(0, 5)} — {a.client_name}
                    </p>
                    <p className="text-xs text-muted-foreground">{a.barber_name} · {a.service_name}</p>
                  </div>
                  <span className={`text-[10px] shrink-0 px-2 py-0.5 rounded-full ${statusClass(a.status)}`}>
                    {statusLabel(a.status)}
                  </span>
                </button>
              ))}
              {hasMore && !showAll && (
                <button
                  onClick={() => setShowAll(true)}
                  className="w-full text-center text-sm text-primary hover:underline py-2"
                >
                  Ver todos ({filteredAppointments.length - AGENDA_LIMIT} restantes)
                </button>
              )}
              {showAll && hasMore && (
                <button
                  onClick={() => setShowAll(false)}
                  className="w-full text-center text-sm text-muted-foreground hover:underline py-2"
                >
                  Mostrar menos
                </button>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Appointment detail popup */}
      <Dialog open={!!selectedAppointment} onOpenChange={(open) => !open && setSelectedAppointment(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <CalendarDays size={20} className="text-primary" />
              Detalhes do Agendamento
            </DialogTitle>
          </DialogHeader>
          {selectedAppointment && (
            <div className="space-y-4">
              <div className="space-y-3">
                <div className="flex items-center gap-3 p-3 rounded-lg bg-secondary/50">
                  <User size={18} className="text-muted-foreground shrink-0" />
                  <div>
                    <p className="text-xs text-muted-foreground">Cliente</p>
                    <p className="font-medium text-sm">{selectedAppointment.client_name}</p>
                  </div>
                </div>

                <div className="flex items-center gap-3 p-3 rounded-lg bg-secondary/50">
                  <Phone size={18} className="text-muted-foreground shrink-0" />
                  <div>
                    <p className="text-xs text-muted-foreground">WhatsApp</p>
                    <p className={`font-medium text-sm ${!selectedAppointment.client_phone ? "text-muted-foreground italic" : ""}`}>
                      {selectedAppointment.client_phone || "Sem telefone cadastrado"}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-3 p-3 rounded-lg bg-secondary/50">
                  <Clock size={18} className="text-muted-foreground shrink-0" />
                  <div>
                    <p className="text-xs text-muted-foreground">Data e Hora</p>
                    <p className="font-medium text-sm">
                      {new Date(selectedAppointment.appointment_date + "T00:00:00").toLocaleDateString("pt-BR")} às {selectedAppointment.appointment_time.slice(0, 5)}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-3 p-3 rounded-lg bg-secondary/50">
                  <Scissors size={18} className="text-muted-foreground shrink-0" />
                  <div>
                    <p className="text-xs text-muted-foreground">Serviço · Barbeiro</p>
                    <p className="font-medium text-sm">{selectedAppointment.service_name} · {selectedAppointment.barber_name}</p>
                  </div>
                </div>

                <div className="flex items-center gap-3 p-3 rounded-lg bg-secondary/50">
                  <CalendarDays size={18} className="text-muted-foreground shrink-0" />
                  <div>
                    <p className="text-xs text-muted-foreground">Status</p>
                    <span className={`text-xs px-2 py-0.5 rounded-full ${statusClass(selectedAppointment.status)}`}>
                      {statusLabel(selectedAppointment.status)}
                    </span>
                  </div>
                </div>
              </div>

              <Button
                className="w-full"
                onClick={() => {
                  const id = selectedAppointment.id;
                  setSelectedAppointment(null);
                  navigate(`/admin/agendamentos?id=${id}`);
                }}
              >
                <CalendarDays size={16} className="mr-2" />
                Ir para Agendamentos
              </Button>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
};

export default AgendaSection;
