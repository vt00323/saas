import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useTenant } from "@/contexts/TenantContext";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Save, Clock } from "lucide-react";

const HOUR_OPTIONS = [
  { value: "1", label: "1 hora antes" },
  { value: "2", label: "2 horas antes" },
  { value: "4", label: "4 horas antes" },
  { value: "6", label: "6 horas antes" },
  { value: "12", label: "12 horas antes" },
  { value: "24", label: "24 horas antes" },
];

const CancellationConfig = () => {
  const { barbershopId } = useTenant();
  const { toast } = useToast();
  const [allowCancellation, setAllowCancellation] = useState(true);
  const [minHours, setMinHours] = useState("2");
  const [saving, setSaving] = useState(false);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    if (!barbershopId) return;
    supabase
      .from("barbershops")
      .select("allow_client_cancellation, cancellation_min_hours")
      .eq("id", barbershopId)
      .single()
      .then(({ data }) => {
        if (data) {
          setAllowCancellation((data as any).allow_client_cancellation ?? true);
          setMinHours(String((data as any).cancellation_min_hours ?? 2));
        }
        setLoaded(true);
      });
  }, [barbershopId]);

  const handleSave = async () => {
    if (!barbershopId) return;
    setSaving(true);
    const { error } = await supabase
      .from("barbershops")
      .update({
        allow_client_cancellation: allowCancellation,
        cancellation_min_hours: parseInt(minHours),
      } as any)
      .eq("id", barbershopId);
    setSaving(false);
    if (error) {
      toast({ title: "Erro ao salvar", description: error.message, variant: "destructive" });
    } else {
      toast({ title: "Configurações de cancelamento salvas!" });
    }
  };

  if (!loaded) return null;

  return (
    <section className="bg-card border border-border rounded-xl p-6 space-y-4">
      <h2 className="text-lg font-bold flex items-center gap-2">
        <Clock size={20} className="text-primary" /> Cancelamento pelo Cliente
      </h2>
      <p className="text-sm text-muted-foreground">
        Configure se os clientes podem cancelar agendamentos e o tempo mínimo de antecedência.
      </p>

      <div className="flex items-center justify-between">
        <Label htmlFor="allow-cancel">Permitir cancelamento pelo cliente</Label>
        <Switch
          id="allow-cancel"
          checked={allowCancellation}
          onCheckedChange={setAllowCancellation}
        />
      </div>

      {allowCancellation && (
        <div>
          <Label>Tempo mínimo de antecedência</Label>
          <Select value={minHours} onValueChange={setMinHours}>
            <SelectTrigger className="mt-1">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {HOUR_OPTIONS.map((opt) => (
                <SelectItem key={opt.value} value={opt.value}>
                  {opt.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <p className="text-xs text-muted-foreground mt-1">
            O cliente só poderá cancelar se faltar pelo menos {minHours}h para o horário marcado.
          </p>
        </div>
      )}

      <Button onClick={handleSave} disabled={saving} className="gap-2">
        <Save size={16} />
        {saving ? "Salvando..." : "Salvar"}
      </Button>
    </section>
  );
};

export default CancellationConfig;
