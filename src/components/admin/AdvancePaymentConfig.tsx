import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useTenant } from "@/contexts/TenantContext";
import { useToast } from "@/hooks/use-toast";
import { Switch } from "@/components/ui/switch";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Shield, Ban, Save, Loader2, CalendarOff, Clock, CalendarDays, Timer, AlertTriangle } from "lucide-react";
import { format, addDays, addHours, isBefore } from "date-fns";
import { ptBR } from "date-fns/locale";
import { motion, AnimatePresence } from "framer-motion";

type BlockMode = "total" | "scheduled";

const quickBlockOptions = [
  { label: "1 hora", hours: 1 },
  { label: "2 horas", hours: 2 },
  { label: "Hoje", hours: -1 },
  { label: "Amanhã", hours: -2 },
  { label: "3 dias", hours: 72 },
  { label: "1 semana", hours: 168 },
];

const AdvancePaymentConfig = () => {
  const { barbershopId } = useTenant();
  const { toast } = useToast();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  // Advance payment state
  const [advanceEnabled, setAdvanceEnabled] = useState(false);
  const [advanceType, setAdvanceType] = useState("none");
  const [advanceValue, setAdvanceValue] = useState("");

  // Booking block state
  const [bookingBlocked, setBookingBlocked] = useState(false);
  const [blockingMessage, setBlockingMessage] = useState("");
  const [blockMode, setBlockMode] = useState<BlockMode>("total");
  const [blockUntilDate, setBlockUntilDate] = useState("");
  const [blockUntilTime, setBlockUntilTime] = useState("");

  useEffect(() => {
    if (!barbershopId) return;
    const fetchConfig = async () => {
      const { data } = await supabase
        .from("barbershops")
        .select("advance_payment_enabled, advance_payment_type, advance_payment_value, booking_blocked, blocking_message")
        .eq("id", barbershopId)
        .single();
      if (data) {
        setAdvanceEnabled((data as any).advance_payment_enabled ?? false);
        setAdvanceType((data as any).advance_payment_type ?? "none");
        setAdvanceValue((data as any).advance_payment_value ? String((data as any).advance_payment_value) : "");
        setBookingBlocked((data as any).booking_blocked ?? false);
        setBlockingMessage((data as any).blocking_message ?? "");
      }
      setLoading(false);
    };
    fetchConfig();
  }, [barbershopId]);

  // Auto-unblock timer
  useEffect(() => {
    if (!bookingBlocked || !blockUntilDate || !blockUntilTime) return;
    const until = new Date(`${blockUntilDate}T${blockUntilTime}:00`);
    const now = new Date();
    if (isBefore(until, now)) return;

    const ms = until.getTime() - now.getTime();
    const timeout = setTimeout(async () => {
      if (!barbershopId) return;
      await supabase.from("barbershops").update({
        booking_blocked: false,
        blocking_message: null,
      } as any).eq("id", barbershopId);
      setBookingBlocked(false);
      setBlockingMessage("");
      setBlockUntilDate("");
      setBlockUntilTime("");
      toast({ title: "Agenda reaberta automaticamente!", description: "O período de bloqueio expirou." });
    }, Math.min(ms, 2147483647));

    return () => clearTimeout(timeout);
  }, [bookingBlocked, blockUntilDate, blockUntilTime, barbershopId]);

  const applyQuickBlock = (hours: number) => {
    const now = new Date();
    let target: Date;

    if (hours === -1) {
      // End of today
      target = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59);
    } else if (hours === -2) {
      // End of tomorrow
      target = addDays(now, 1);
      target = new Date(target.getFullYear(), target.getMonth(), target.getDate(), 23, 59);
    } else {
      target = addHours(now, hours);
    }

    setBlockUntilDate(format(target, "yyyy-MM-dd"));
    setBlockUntilTime(format(target, "HH:mm"));
    setBlockMode("scheduled");
  };

  const handleSave = async () => {
    if (!barbershopId) return;
    setSaving(true);

    const isScheduled = blockMode === "scheduled" && blockUntilDate && blockUntilTime;
    let finalMessage = blockingMessage;

    if (bookingBlocked && isScheduled) {
      const until = new Date(`${blockUntilDate}T${blockUntilTime}:00`);
      const formatted = format(until, "dd/MM 'às' HH:mm", { locale: ptBR });
      if (!finalMessage.trim()) {
        finalMessage = `Agendamentos pausados até ${formatted}`;
      }
    }

    const updateData: Record<string, unknown> = {
      advance_payment_enabled: advanceEnabled,
      advance_payment_type: advanceEnabled ? advanceType : "none",
      advance_payment_value: advanceEnabled && advanceType !== "half" && advanceType !== "none" ? Number(advanceValue) || null : null,
      booking_blocked: bookingBlocked,
      blocking_message: bookingBlocked ? finalMessage : null,
    };

    const { error } = await supabase
      .from("barbershops")
      .update(updateData as any)
      .eq("id", barbershopId);

    setSaving(false);
    if (error) {
      toast({ title: "Erro ao salvar", description: error.message, variant: "destructive" });
    } else {
      toast({ title: "Salvo!", description: "Configurações atualizadas." });
    }
  };

  const nowStr = new Date().toISOString().split("T")[0];

  if (loading) {
    return <div className="flex items-center justify-center py-8 text-muted-foreground"><Loader2 className="animate-spin mr-2" size={18} />Carregando...</div>;
  }

  return (
    <div className="space-y-8">
      {/* Advance Payment */}
      <section className="bg-card border border-border rounded-xl p-6 space-y-4">
        <h2 className="text-lg font-bold flex items-center gap-2">
          <Shield size={20} className="text-primary" /> Pagamento Antecipado (Anti No-Show)
        </h2>
        <p className="text-sm text-muted-foreground">
          Exija pagamento antecipado para confirmar agendamentos e reduzir faltas.
        </p>

        <div className="flex items-center justify-between">
          <Label htmlFor="advanceToggle" className="font-medium">Exigir pagamento antecipado</Label>
          <Switch
            id="advanceToggle"
            checked={advanceEnabled}
            onCheckedChange={setAdvanceEnabled}
          />
        </div>

        {advanceEnabled && (
          <div className="space-y-4 pt-2 border-t border-border">
            <div>
              <Label>Tipo de cobrança</Label>
              <Select value={advanceType} onValueChange={setAdvanceType}>
                <SelectTrigger className="mt-1">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="percentage">Percentual (%)</SelectItem>
                  <SelectItem value="fixed">Valor fixo (R$)</SelectItem>
                  <SelectItem value="half">Metade antes / metade depois (50%)</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {advanceType === "percentage" && (
              <div>
                <Label>Percentual a cobrar (%)</Label>
                <Input
                  type="number"
                  min="1"
                  max="100"
                  value={advanceValue}
                  onChange={(e) => setAdvanceValue(e.target.value)}
                  placeholder="Ex: 30"
                  className="mt-1"
                />
                <p className="text-xs text-muted-foreground mt-1">O cliente pagará esse percentual do valor do serviço antecipadamente.</p>
              </div>
            )}

            {advanceType === "fixed" && (
              <div>
                <Label>Valor fixo (R$)</Label>
                <Input
                  type="number"
                  min="1"
                  step="0.01"
                  value={advanceValue}
                  onChange={(e) => setAdvanceValue(e.target.value)}
                  placeholder="Ex: 20.00"
                  className="mt-1"
                />
                <p className="text-xs text-muted-foreground mt-1">Valor fixo cobrado independente do serviço.</p>
              </div>
            )}

            {advanceType === "half" && (
              <p className="text-sm text-muted-foreground bg-muted/50 p-3 rounded-lg">
                O cliente pagará 50% do valor do serviço agora e os outros 50% na barbearia.
              </p>
            )}
          </div>
        )}
      </section>

      {/* Booking Block */}
      <section className="bg-card border border-border rounded-xl p-6 space-y-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-destructive/10 flex items-center justify-center">
            <CalendarOff size={20} className="text-destructive" />
          </div>
          <div>
            <h2 className="text-lg font-bold">Bloqueio de Agendamentos</h2>
            <p className="text-sm text-muted-foreground">Pause temporariamente novos agendamentos</p>
          </div>
        </div>

        <div className="flex items-center justify-between p-3 rounded-lg bg-muted/30 border border-border/50">
          <div className="flex items-center gap-2">
            <Ban size={16} className={bookingBlocked ? "text-destructive" : "text-muted-foreground"} />
            <Label htmlFor="blockToggle" className="font-medium cursor-pointer">
              {bookingBlocked ? "Agendamentos bloqueados" : "Agendamentos liberados"}
            </Label>
          </div>
          <Switch
            id="blockToggle"
            checked={bookingBlocked}
            onCheckedChange={(val) => {
              setBookingBlocked(val);
              if (!val) {
                setBlockUntilDate("");
                setBlockUntilTime("");
                setBlockMode("total");
              }
            }}
          />
        </div>

        <AnimatePresence>
          {bookingBlocked && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: 0.25 }}
              className="space-y-4 overflow-hidden"
            >
              {/* Block mode */}
              <div className="grid grid-cols-2 gap-2">
                <button
                  onClick={() => setBlockMode("total")}
                  className={`p-3 rounded-xl border text-left transition-all ${
                    blockMode === "total"
                      ? "border-destructive/50 bg-destructive/5 ring-1 ring-destructive/20"
                      : "border-border hover:border-primary/30"
                  }`}
                >
                  <div className="flex items-center gap-2 mb-1">
                    <Ban size={14} className={blockMode === "total" ? "text-destructive" : "text-muted-foreground"} />
                    <span className="text-sm font-medium">Indefinido</span>
                  </div>
                  <p className="text-xs text-muted-foreground">Bloqueia até você reabrir manualmente</p>
                </button>

                <button
                  onClick={() => setBlockMode("scheduled")}
                  className={`p-3 rounded-xl border text-left transition-all ${
                    blockMode === "scheduled"
                      ? "border-primary/50 bg-primary/5 ring-1 ring-primary/20"
                      : "border-border hover:border-primary/30"
                  }`}
                >
                  <div className="flex items-center gap-2 mb-1">
                    <Timer size={14} className={blockMode === "scheduled" ? "text-primary" : "text-muted-foreground"} />
                    <span className="text-sm font-medium">Temporário</span>
                  </div>
                  <p className="text-xs text-muted-foreground">Reabre automaticamente na data/hora</p>
                </button>
              </div>

              {/* Quick block buttons */}
              {blockMode === "scheduled" && (
                <motion.div
                  initial={{ opacity: 0, y: -8 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="space-y-3"
                >
                  <Label className="text-xs text-muted-foreground flex items-center gap-1.5">
                    <Clock size={12} /> Bloqueio rápido
                  </Label>
                  <div className="flex flex-wrap gap-2">
                    {quickBlockOptions.map((opt) => (
                      <Button
                        key={opt.label}
                        type="button"
                        variant="outline"
                        size="sm"
                        className="text-xs h-7 px-3 hover:border-primary/50 hover:bg-primary/5"
                        onClick={() => applyQuickBlock(opt.hours)}
                      >
                        {opt.label}
                      </Button>
                    ))}
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <Label className="text-xs">Reabrir em (data)</Label>
                      <Input
                        type="date"
                        value={blockUntilDate}
                        onChange={(e) => setBlockUntilDate(e.target.value)}
                        min={nowStr}
                        className="mt-1 h-9 text-sm"
                      />
                    </div>
                    <div>
                      <Label className="text-xs">Horário</Label>
                      <Input
                        type="time"
                        value={blockUntilTime}
                        onChange={(e) => setBlockUntilTime(e.target.value)}
                        className="mt-1 h-9 text-sm"
                      />
                    </div>
                  </div>

                  {blockUntilDate && blockUntilTime && (
                    <motion.div
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      className="flex items-center gap-2 p-2 rounded-lg bg-primary/5 border border-primary/20"
                    >
                      <CalendarDays size={14} className="text-primary shrink-0" />
                      <p className="text-xs text-foreground">
                        Reabre em{" "}
                        <span className="font-semibold text-primary">
                          {format(new Date(`${blockUntilDate}T${blockUntilTime}:00`), "dd/MM/yyyy 'às' HH:mm", { locale: ptBR })}
                        </span>
                      </p>
                    </motion.div>
                  )}
                </motion.div>
              )}

              {/* Warning for indefinite */}
              {blockMode === "total" && (
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  className="flex items-start gap-2.5 p-3 rounded-lg bg-destructive/5 border border-destructive/20"
                >
                  <AlertTriangle size={16} className="text-destructive shrink-0 mt-0.5" />
                  <p className="text-xs text-muted-foreground">
                    A agenda ficará bloqueada indefinidamente até você desativar este bloqueio manualmente.
                  </p>
                </motion.div>
              )}

              {/* Message */}
              <div>
                <Label className="text-xs">Mensagem para os clientes</Label>
                <Textarea
                  value={blockingMessage}
                  onChange={(e) => setBlockingMessage(e.target.value)}
                  placeholder="Ex: Estamos em recesso até o dia 10. Voltamos em breve!"
                  className="mt-1 text-sm"
                  rows={3}
                  maxLength={300}
                />
                <p className="text-[10px] text-muted-foreground text-right mt-0.5">{blockingMessage.length}/300</p>
              </div>

              {/* Status badge */}
              <div className="flex items-center gap-2">
                <Badge variant="outline" className="border-destructive/50 text-destructive bg-destructive/10 gap-1 text-xs">
                  <Ban size={10} /> Bloqueado
                </Badge>
                {blockMode === "scheduled" && blockUntilDate && blockUntilTime && (
                  <Badge variant="outline" className="border-primary/50 text-primary bg-primary/10 gap-1 text-xs">
                    <Timer size={10} /> Temporário
                  </Badge>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </section>

      <Button onClick={handleSave} disabled={saving} className="w-full bg-gradient-gold text-primary-foreground hover:opacity-90 gap-2">
        <Save size={18} />
        {saving ? "Salvando..." : "Salvar Configurações"}
      </Button>
    </div>
  );
};

export default AdvancePaymentConfig;
