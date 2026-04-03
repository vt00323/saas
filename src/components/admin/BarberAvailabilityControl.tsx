import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { Switch } from "@/components/ui/switch";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Clock, Power, PowerOff, CalendarClock } from "lucide-react";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";

interface BarberAvailabilityControlProps {
  barberId: string;
  barberName: string;
  isAvailable: boolean;
  unavailableUntil: string | null;
  unavailableMessage: string | null;
  onUpdate: () => void;
}

const BarberAvailabilityControl = ({
  barberId,
  barberName,
  isAvailable,
  unavailableUntil,
  unavailableMessage,
  onUpdate,
}: BarberAvailabilityControlProps) => {
  const { toast } = useToast();
  const [available, setAvailable] = useState(isAvailable);
  const [returnDate, setReturnDate] = useState("");
  const [returnTime, setReturnTime] = useState("");
  const [message, setMessage] = useState(unavailableMessage || "");
  const [saving, setSaving] = useState(false);
  const [expanded, setExpanded] = useState(false);

  useEffect(() => {
    setAvailable(isAvailable);
    setMessage(unavailableMessage || "");
    if (unavailableUntil) {
      const d = new Date(unavailableUntil);
      setReturnDate(d.toISOString().split("T")[0]);
      setReturnTime(d.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit", hour12: false }));
    } else {
      setReturnDate("");
      setReturnTime("");
    }
  }, [isAvailable, unavailableUntil, unavailableMessage]);

  // Check if auto-reopen time passed (client-side refresh)
  useEffect(() => {
    if (!isAvailable && unavailableUntil) {
      const until = new Date(unavailableUntil).getTime();
      const now = Date.now();
      if (until <= now) {
        // Auto reopen
        handleToggle(true);
      } else {
        const timeout = setTimeout(() => handleToggle(true), until - now);
        return () => clearTimeout(timeout);
      }
    }
  }, [isAvailable, unavailableUntil]);

  const handleToggle = async (newValue: boolean) => {
    setSaving(true);
    const payload: Record<string, any> = { is_available: newValue };

    if (newValue) {
      // Reopening
      payload.unavailable_until = null;
      payload.unavailable_message = null;
    } else {
      // Closing
      if (returnDate && returnTime) {
        payload.unavailable_until = new Date(`${returnDate}T${returnTime}:00`).toISOString();
      }
      payload.unavailable_message = message.trim() || null;
    }

    const { error } = await supabase.from("barbers").update(payload).eq("id", barberId);
    setSaving(false);

    if (error) {
      toast({ title: "Erro", description: error.message, variant: "destructive" });
      return;
    }

    setAvailable(newValue);
    toast({
      title: newValue ? "Agenda reaberta" : "Agenda fechada",
      description: newValue
        ? `${barberName} está disponível para agendamentos.`
        : `${barberName} está temporariamente indisponível.`,
    });
    onUpdate();
  };

  const handleSaveClosedSettings = async () => {
    setSaving(true);
    const payload: Record<string, any> = {
      is_available: false,
      unavailable_message: message.trim() || null,
      unavailable_until: returnDate && returnTime
        ? new Date(`${returnDate}T${returnTime}:00`).toISOString()
        : null,
    };

    const { error } = await supabase.from("barbers").update(payload).eq("id", barberId);
    setSaving(false);

    if (error) {
      toast({ title: "Erro", description: error.message, variant: "destructive" });
      return;
    }

    toast({ title: "Configuração salva" });
    onUpdate();
  };

  const formatUntil = (dateStr: string) => {
    try {
      const d = new Date(dateStr);
      return format(d, "dd/MM 'às' HH:mm", { locale: ptBR });
    } catch {
      return dateStr;
    }
  };

  const nowStr = new Date().toISOString().split("T")[0];

  return (
    <div className="space-y-3">
      {/* Status line */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          {available ? (
            <Badge variant="outline" className="border-emerald-500/50 text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 gap-1">
              <Power size={12} /> Aberto
            </Badge>
          ) : (
            <Badge variant="outline" className="border-destructive/50 text-destructive bg-destructive/10 gap-1">
              <PowerOff size={12} /> Fechado
            </Badge>
          )}
          {!available && unavailableUntil && (
            <span className="text-xs text-muted-foreground flex items-center gap-1">
              <CalendarClock size={12} /> Retorna {formatUntil(unavailableUntil)}
            </span>
          )}
        </div>

        <div className="flex items-center gap-2">
          <Label htmlFor={`avail-${barberId}`} className="text-xs text-muted-foreground cursor-pointer">
            {available ? "Disponível" : "Indisponível"}
          </Label>
          <Switch
            id={`avail-${barberId}`}
            checked={available}
            onCheckedChange={(val) => {
              if (val) {
                handleToggle(true);
              } else {
                setExpanded(true);
                setAvailable(false);
              }
            }}
            disabled={saving}
          />
        </div>
      </div>

      {/* Closed message preview */}
      {!available && unavailableMessage && !expanded && (
        <p className="text-xs text-muted-foreground italic pl-1">
          "{unavailableMessage}"
        </p>
      )}

      {/* Expand to configure */}
      {!available && !expanded && (
        <Button variant="ghost" size="sm" className="text-xs h-7 px-2" onClick={() => setExpanded(true)}>
          <Clock size={12} className="mr-1" /> Editar configuração
        </Button>
      )}

      {/* Configuration panel */}
      {!available && expanded && (
        <div className="space-y-3 p-3 rounded-lg border border-border bg-muted/30">
          <div className="grid grid-cols-2 gap-2">
            <div>
              <Label className="text-xs">Data de retorno</Label>
              <Input
                type="date"
                value={returnDate}
                onChange={(e) => setReturnDate(e.target.value)}
                min={nowStr}
                className="mt-1 h-8 text-sm"
              />
            </div>
            <div>
              <Label className="text-xs">Horário de retorno</Label>
              <Input
                type="time"
                value={returnTime}
                onChange={(e) => setReturnTime(e.target.value)}
                className="mt-1 h-8 text-sm"
              />
            </div>
          </div>

          <div>
            <Label className="text-xs">Mensagem personalizada (opcional)</Label>
            <Textarea
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="Ex: Em horário de almoço, Feriado..."
              className="mt-1 min-h-[60px] text-sm resize-none"
              maxLength={200}
            />
            <p className="text-[10px] text-muted-foreground text-right mt-0.5">{message.length}/200</p>
          </div>

          <div className="flex gap-2">
            <Button
              size="sm"
              onClick={handleSaveClosedSettings}
              disabled={saving}
              className="bg-gradient-gold text-primary-foreground hover:opacity-90"
            >
              {saving ? "Salvando..." : "Salvar"}
            </Button>
            <Button size="sm" variant="ghost" onClick={() => setExpanded(false)}>
              Fechar
            </Button>
          </div>
        </div>
      )}
    </div>
  );
};

export default BarberAvailabilityControl;
