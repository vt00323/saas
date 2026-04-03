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
import { Shield, Ban, Save, Loader2 } from "lucide-react";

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

  useEffect(() => {
    if (!barbershopId) return;
    const fetch = async () => {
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
    fetch();
  }, [barbershopId]);

  const handleSave = async () => {
    if (!barbershopId) return;
    setSaving(true);

    const updateData: Record<string, unknown> = {
      advance_payment_enabled: advanceEnabled,
      advance_payment_type: advanceEnabled ? advanceType : "none",
      advance_payment_value: advanceEnabled && advanceType !== "half" && advanceType !== "none" ? Number(advanceValue) || null : null,
      booking_blocked: bookingBlocked,
      blocking_message: bookingBlocked ? blockingMessage : null,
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
        <h2 className="text-lg font-bold flex items-center gap-2">
          <Ban size={20} className="text-primary" /> Bloqueio de Agendamentos
        </h2>
        <p className="text-sm text-muted-foreground">
          Bloqueie temporariamente novos agendamentos e exiba uma mensagem personalizada.
        </p>

        <div className="flex items-center justify-between">
          <Label htmlFor="blockToggle" className="font-medium">Bloquear novos agendamentos</Label>
          <Switch
            id="blockToggle"
            checked={bookingBlocked}
            onCheckedChange={setBookingBlocked}
          />
        </div>

        {bookingBlocked && (
          <div className="pt-2 border-t border-border">
            <Label>Mensagem para os clientes</Label>
            <Textarea
              value={blockingMessage}
              onChange={(e) => setBlockingMessage(e.target.value)}
              placeholder="Ex: Estamos em recesso até o dia 10. Voltamos em breve!"
              className="mt-1"
              rows={3}
            />
          </div>
        )}
      </section>

      <Button onClick={handleSave} disabled={saving} className="w-full bg-gradient-gold text-primary-foreground hover:opacity-90 gap-2">
        <Save size={18} />
        {saving ? "Salvando..." : "Salvar Configurações"}
      </Button>
    </div>
  );
};

export default AdvancePaymentConfig;
