import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useTenant } from "@/contexts/TenantContext";
import { useIsOwner } from "@/hooks/useIsOwner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { toast } from "@/hooks/use-toast";
import { Wifi, CheckCircle, XCircle, Loader2, Eye, EyeOff, Save } from "lucide-react";

const EvolutionApiConfig = () => {
  const { barbershopId } = useTenant();
  const { isOwner } = useIsOwner();
  const canAccess = isOwner;

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState<"active" | "inactive" | null>(null);
  const [serverUrl, setServerUrl] = useState("");
  const [instanceName, setInstanceName] = useState("");
  const [apiKey, setApiKey] = useState("");
  const [showKey, setShowKey] = useState(false);

  useEffect(() => {
    if (!barbershopId || !canAccess) { setLoading(false); return; }
    const fetch = async () => {
      try {
        const { data } = await supabase
          .from("integrations")
          .select("config, status")
          .eq("barbershop_id", barbershopId)
          .eq("type", "evolution_api")
          .maybeSingle();
        if (data) {
          const c = data.config as any;
          setStatus(data.status as "active" | "inactive");
          setServerUrl(c?.server_url || "");
          setInstanceName(c?.instance_name || "");
          setApiKey(c?.api_key || "");
        } else {
          setStatus(null);
        }
      } catch {
        console.error("Failed to fetch evolution config");
      } finally {
        setLoading(false);
      }
    };
    fetch();
  }, [barbershopId, canAccess]);

  if (!canAccess) return null;

  const handleSave = async () => {
    if (!barbershopId || !serverUrl.trim() || !instanceName.trim() || !apiKey.trim()) {
      toast({ title: "Preencha todos os campos", variant: "destructive" });
      return;
    }
    setSaving(true);
    try {
      const config = {
        server_url: serverUrl.trim().replace(/\/+$/, ""),
        instance_name: instanceName.trim(),
        api_key: apiKey.trim(),
      };

      const { error } = await supabase
        .from("integrations")
        .upsert(
          { barbershop_id: barbershopId, type: "evolution_api", config, status: "active" },
          { onConflict: "barbershop_id,type" }
        );

      if (error) {
        toast({ title: "Erro ao salvar", description: error.message, variant: "destructive" });
      } else {
        setStatus("active");
        toast({ title: "Evolution API configurada!", description: "Configuração salva com sucesso." });

        await supabase.from("activity_logs").insert({
          action: "update",
          entity_type: "integration",
          entity_id: barbershopId,
          description: "Evolution API configurada",
          barbershop_id: barbershopId,
        });
      }
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center gap-2 text-muted-foreground py-4">
        <Loader2 size={16} className="animate-spin" /> Carregando...
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Wifi size={18} className="text-primary" />
          <span className="font-semibold">Evolution API</span>
        </div>
        {status === "active" ? (
          <Badge variant="default" className="gap-1">
            <CheckCircle size={12} /> Configurada
          </Badge>
        ) : (
          <Badge variant="secondary" className="gap-1">
            <XCircle size={12} /> Não configurada
          </Badge>
        )}
      </div>

      <p className="text-sm text-muted-foreground">
        Configure a Evolution API para envio de mensagens WhatsApp desta barbearia.
      </p>

      <div className="space-y-3">
        <div>
          <Label htmlFor="evo-server">Server URL *</Label>
          <Input
            id="evo-server"
            value={serverUrl}
            onChange={(e) => setServerUrl(e.target.value)}
            placeholder="https://api.evolution.example.com"
            className="mt-1"
          />
        </div>
        <div>
          <Label htmlFor="evo-instance">Instance Name *</Label>
          <Input
            id="evo-instance"
            value={instanceName}
            onChange={(e) => setInstanceName(e.target.value)}
            placeholder="minha-instancia"
            className="mt-1"
          />
        </div>
        <div>
          <Label htmlFor="evo-key">API Key *</Label>
          <div className="relative mt-1">
            <Input
              id="evo-key"
              type={showKey ? "text" : "password"}
              value={apiKey}
              onChange={(e) => setApiKey(e.target.value)}
              placeholder="Sua API Key da Evolution"
              className="pr-10"
            />
            <button
              type="button"
              onClick={() => setShowKey(!showKey)}
              className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
            >
              {showKey ? <EyeOff size={16} /> : <Eye size={16} />}
            </button>
          </div>
        </div>

        <Button onClick={handleSave} disabled={saving || !serverUrl.trim() || !instanceName.trim() || !apiKey.trim()} className="w-full gap-1.5">
          {saving ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />}
          {saving ? "Salvando..." : "Salvar configuração"}
        </Button>
      </div>
    </div>
  );
};

export default EvolutionApiConfig;
