import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import { CalendarDays, Clock, Loader2 } from "lucide-react";
import { DayPicker } from "react-day-picker";
import { ptBR } from "date-fns/locale";

type RescheduleModalProps = {
  open: boolean;
  onClose: () => void;
  appointmentId: string;
  barberId: string;
  barbershopId: string;
  userId: string;
  currentDate: string;
  currentTime: string;
  serviceName: string;
  barberName: string;
  onSuccess: () => void;
};

const RescheduleModal = ({
  open, onClose, appointmentId, barberId, barbershopId,
  userId, currentDate, currentTime, serviceName, barberName, onSuccess,
}: RescheduleModalProps) => {
  const { toast } = useToast();
  const [selectedDate, setSelectedDate] = useState<Date | undefined>(undefined);
  const [selectedTime, setSelectedTime] = useState<string | null>(null);
  const [availableSlots, setAvailableSlots] = useState<string[]>([]);
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  // Fetch available time slots when date changes
  useEffect(() => {
    if (!selectedDate || !barberId || !barbershopId) return;
    setSelectedTime(null);
    setLoadingSlots(true);

    const fetchSlots = async () => {
      const dateStr = `${selectedDate.getFullYear()}-${String(selectedDate.getMonth() + 1).padStart(2, "0")}-${String(selectedDate.getDate()).padStart(2, "0")}`;

      // Get barber schedules for this day of week
      const dayOfWeek = selectedDate.getDay();
      const { data: schedules } = await supabase
        .from("barber_schedules" as any)
        .select("start_time, end_time, lunch_start, lunch_end")
        .eq("barber_id", barberId)
        .eq("day_of_week", dayOfWeek)
        .eq("is_active", true);

      // Generate slots from schedules
      let slots: string[] = [];
      if (schedules && schedules.length > 0) {
        for (const sched of schedules as any[]) {
          const [sh, sm] = sched.start_time.split(":").map(Number);
          const [eh, em] = sched.end_time.split(":").map(Number);
          const startMin = sh * 60 + sm;
          const endMin = eh * 60 + em;
          let lunchStart = -1, lunchEnd = -1;
          if (sched.lunch_start && sched.lunch_end) {
            const [lsh, lsm] = sched.lunch_start.split(":").map(Number);
            const [leh, lem] = sched.lunch_end.split(":").map(Number);
            lunchStart = lsh * 60 + lsm;
            lunchEnd = leh * 60 + lem;
          }
          for (let m = startMin; m < endMin; m += 30) {
            if (lunchStart >= 0 && m >= lunchStart && m < lunchEnd) continue;
            const hh = String(Math.floor(m / 60)).padStart(2, "0");
            const mm = String(m % 60).padStart(2, "0");
            slots.push(`${hh}:${mm}`);
          }
        }
      } else {
        // Fallback slots
        slots = ["08:00","08:30","09:00","09:30","10:00","10:30","11:00","11:30",
                 "13:00","13:30","14:00","14:30","15:00","15:30","16:00","16:30",
                 "17:00","17:30","18:00"];
      }

      // Get existing appointments for that date/barber
      const { data: existing } = await supabase
        .from("appointments")
        .select("appointment_time")
        .eq("barber_id", barberId)
        .eq("appointment_date", dateStr)
        .in("status", ["pending", "confirmed"])
        .neq("id", appointmentId);

      const bookedTimes = new Set((existing || []).map((a: any) => a.appointment_time.slice(0, 5)));

      // Get blocked times
      const { data: blocked } = await supabase
        .from("blocked_times")
        .select("all_day, start_time, end_time")
        .eq("barber_id", barberId)
        .lte("blocked_date", dateStr)
        .or(`end_date.gte.${dateStr},end_date.is.null`);

      const blockedSlots = new Set<string>();
      (blocked || []).forEach((b: any) => {
        if (b.all_day) {
          slots.forEach(s => blockedSlots.add(s));
        } else if (b.start_time && b.end_time) {
          const [bsh, bsm] = b.start_time.split(":").map(Number);
          const [beh, bem] = b.end_time.split(":").map(Number);
          const bs = bsh * 60 + bsm;
          const be = beh * 60 + bem;
          slots.forEach(s => {
            const [h, m] = s.split(":").map(Number);
            const sm = h * 60 + m;
            if (sm >= bs && sm < be) blockedSlots.add(s);
          });
        }
      });

      // Filter past times if today
      const now = new Date();
      const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
      const available = slots.filter(s => {
        if (bookedTimes.has(s)) return false;
        if (blockedSlots.has(s)) return false;
        if (dateStr === today) {
          const [h, m] = s.split(":").map(Number);
          const slotMin = h * 60 + m;
          const nowMin = now.getHours() * 60 + now.getMinutes() + 60; // +1h buffer
          if (slotMin <= nowMin) return false;
        }
        return true;
      });

      setAvailableSlots(available);
      setLoadingSlots(false);
    };

    fetchSlots();
  }, [selectedDate, barberId, barbershopId, appointmentId]);

  const handleSubmit = async () => {
    if (!selectedDate || !selectedTime) return;
    setSubmitting(true);

    const dateStr = `${selectedDate.getFullYear()}-${String(selectedDate.getMonth() + 1).padStart(2, "0")}-${String(selectedDate.getDate()).padStart(2, "0")}`;
    const timeStr = `${selectedTime}:00`;

    const { data, error } = await supabase.rpc("reschedule_appointment_secure" as any, {
      _appointment_id: appointmentId,
      _new_date: dateStr,
      _new_time: timeStr,
      _user_id: userId,
    });

    if (error) {
      toast({ title: "Erro ao reagendar", description: error.message, variant: "destructive" });
    } else {
      toast({ title: "Agendamento reagendado com sucesso!" });
      onSuccess();
      onClose();
    }
    setSubmitting(false);
  };

  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate());

  return (
    <Dialog open={open} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="bg-card border-border max-w-md max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <CalendarDays size={20} className="text-primary" />
            Reagendar Agendamento
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          <div className="bg-muted/50 rounded-lg p-3 text-sm">
            <p><strong>{serviceName}</strong> com <strong>{barberName}</strong></p>
            <p className="text-muted-foreground">
              Atual: {new Date(currentDate + "T12:00:00").toLocaleDateString("pt-BR")} às {currentTime.slice(0, 5)}
            </p>
          </div>

          {/* Date picker */}
          <div>
            <p className="text-sm font-medium mb-2">Selecione a nova data:</p>
            <div className="flex justify-center">
              <DayPicker
                mode="single"
                selected={selectedDate}
                onSelect={setSelectedDate}
                locale={ptBR}
                disabled={{ before: new Date() }}
                className="rounded-lg border border-border p-2"
              />
            </div>
          </div>

          {/* Time slots */}
          {selectedDate && (
            <div>
              <p className="text-sm font-medium mb-2 flex items-center gap-1">
                <Clock size={14} /> Horários disponíveis:
              </p>
              {loadingSlots ? (
                <div className="flex items-center justify-center py-4">
                  <Loader2 size={20} className="animate-spin text-muted-foreground" />
                </div>
              ) : availableSlots.length === 0 ? (
                <p className="text-sm text-muted-foreground text-center py-4">
                  Nenhum horário disponível nesta data.
                </p>
              ) : (
                <div className="grid grid-cols-4 gap-2">
                  {availableSlots.map(slot => (
                    <button
                      key={slot}
                      onClick={() => setSelectedTime(slot)}
                      className={`text-sm py-2 rounded-lg border transition-colors ${
                        selectedTime === slot
                          ? "bg-primary text-primary-foreground border-primary"
                          : "border-border hover:border-primary/50 text-foreground"
                      }`}
                    >
                      {slot}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Submit */}
          <div className="flex gap-2 pt-2">
            <Button variant="outline" onClick={onClose} className="flex-1">
              Cancelar
            </Button>
            <Button
              onClick={handleSubmit}
              disabled={!selectedDate || !selectedTime || submitting}
              className="flex-1 bg-primary text-primary-foreground"
            >
              {submitting ? <Loader2 size={16} className="animate-spin mr-1" /> : null}
              Confirmar Reagendamento
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default RescheduleModal;
