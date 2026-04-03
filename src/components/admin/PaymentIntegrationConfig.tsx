import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useTenant } from "@/contexts/TenantContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { toast } from "@/hooks/use-toast";
import { CreditCard, CheckCircle, XCircle, Loader2, Eye, EyeOff, Unplug } from "lucide-react";

const PaymentIntegrationConfig = () => {
  const { barbershopId } = useTenant();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [savingPublicKey, setSavingPublicKey] = useState(false);
  const [disconnecting, setDisconnecting] = useState(false);

  const [status, setStatus] = useState<"connected" | "disconnected" | null>(null);
  const [accessToken, setAccessToken] = useState("");
  const [publicKey, setPublicKey] = useState("");
  const [showToken, setShowToken] = useState(false);

  useEffect(() => {
    if (!barbershopId) return;
    const fetchStatus = async () => {
      try {
        // Single source of truth: integrations table only
        const { data } = await supabase
          .from("integrations")
          .select("config, status")
          .eq("barbershop_id", barbershopId)
          .eq("type", "mercado_pago")
          .maybeSingle();

        if (data) {
          setStatus(data.status === "active" ? "connected" : "disconnected");
          const c = data.config as any;
          setPublicKey(c?.public_key || "");
        } else {
          setStatus(null);
        }
      } catch {
        console.error("Failed to fetch integration status");
      } finally {
        setLoading(false);
      }
    };
    fetchStatus();
  }, [barbershopId]);

  const handleConnect = async () => {
    if (!barbershopId || !accessToken.trim()) return;
    setSaving(true);
    try {
      const { data: session } = await supabase.auth.getSession();
      const token = session?.session?.access_token;
      if (!token) throw new Error("Não autenticado");

      const projectId = import.meta.env.VITE_SUPABASE_PROJECT_ID;
      const res = await fetch(
        `https://${projectId}.supabase.co/functions/v1/manage-payment-integration`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
          body: JSON.stringify({
            action: "connect",
            barbershop_id: barbershopId,
            access_token: accessToken,
            public_key: publicKey || null,
          }),
        }
      );
      const data = await res.json();
      if (data.error) {
        toast({ title: "Erro", description: data.error, variant: "destructive" });
      } else {
        setStatus("connected");
        setAccessToken("");
        toast({
          title: "Mercado Pago conectado!",
          description: data.mp_user
            ? `Conta: ${data.mp_user.nickname || data.mp_user.email}`
            : "Integração salva com sucesso.",
        });
      }
    } catch (err: any) {
      toast({ title: "Erro", description: err.message, variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  const handleSavePublicKey = async () => {
    if (!barbershopId) return;
    setSavingPublicKey(true);
    try {
      // Fetch current config to merge (preserve access_token)
      const { data: current } = await supabase
        .from("integrations")
        .select("config")
        .eq("barbershop_id", barbershopId)
        .eq("type", "mercado_pago")
        .maybeSingle();

      const currentConfig = (current?.config as any) || {};
      const { error } = await supabase
        .from("integrations")
        .update({ config: { ...currentConfig, public_key: publicKey || null } })
        .eq("barbershop_id", barbershopId)
        .eq("type", "mercado_pago");

      if (error) {
        toast({ title: "Erro", description: error.message, variant: "destructive" });
      } else {
        toast({ title: "Public Key salva!", description: "Pagamentos com cartão agora estão habilitados." });
      }
    } catch (err: any) {
      toast({ title: "Erro", description: err.message, variant: "destructive" });
    } finally {
      setSavingPublicKey(false);
    }
  };

  const handleDisconnect = async () => {
    if (!barbershopId) return;
    setDisconnecting(true);
    try {
      const { data: session } = await supabase.auth.getSession();
      const token = session?.session?.access_token;
      if (!token) throw new Error("Não autenticado");

      const projectId = import.meta.env.VITE_SUPABASE_PROJECT_ID;
      const res = await fetch(
        `https://${projectId}.supabase.co/functions/v1/manage-payment-integration`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
          body: JSON.stringify({ action: "disconnect", barbershop_id: barbershopId }),
        }
      );
      const data = await res.json();
      if (data.error) {
        toast({ title: "Erro", description: data.error, variant: "destructive" });
      } else {
        setStatus("disconnected");
        toast({ title: "Mercado Pago desconectado" });
      }
    } catch (err: any) {
      toast({ title: "Erro", description: err.message, variant: "destructive" });
    } finally {
      setDisconnecting(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center gap-2 text-muted-foreground py-4">
        <Loader2 size={16} className="animate-spin" /> Carregando integração...
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <CreditCard size={18} className="text-primary" />
          <span className="font-semibold">Mercado Pago</span>
        </div>
        {status === "connected" ? (
          <Badge variant="default" className="gap-1"><CheckCircle size={12} /> Conectado</Badge>
        ) : (
          <Badge variant="secondary" className="gap-1"><XCircle size={12} /> Desconectado</Badge>
        )}
      </div>

      {status === "connected" ? (
        <div className="space-y-4">
          <p className="text-sm text-muted-foreground">
            Sua barbearia está recebendo pagamentos via Mercado Pago.
          </p>

          {/* Public Key editor — needed for card payments */}
          <div>
            <Label htmlFor="mp-public-key-edit">Public Key (necessária para pagamento com cartão)</Label>
            <div className="flex gap-2 mt-1">
              <Input
                id="mp-public-key-edit"
                value={publicKey}
                onChange={(e) => setPublicKey(e.target.value)}
                placeholder="APP_USR-..."
              />
              <Button
                size="sm"
                variant="outline"
                disabled={savingPublicKey}
                onClick={handleSavePublicKey}
              >
                {savingPublicKey ? <Loader2 size={14} className="animate-spin" /> : "Salvar"}
              </Button>
            </div>
            {!publicKey && (
              <p className="text-xs text-amber-600 dark:text-amber-400 mt-1">
                Sem Public Key, pagamentos com cartão ficam desabilitados.
              </p>
            )}
          </div>

          <Button variant="outline" size="sm" onClick={handleDisconnect} disabled={disconnecting} className="gap-1.5 text-destructive hover:text-destructive">
            {disconnecting ? <Loader2 size={14} className="animate-spin" /> : <Unplug size={14} />}
            Desconectar
          </Button>
        </div>
      ) : (
        <div className="space-y-3">
          <p className="text-sm text-muted-foreground">
            Cole seu Access Token do Mercado Pago para ativar pagamentos online (Pix, Cartão).
          </p>
          <div>
            <Label htmlFor="mp-token">Access Token *</Label>
            <div className="relative mt-1">
              <Input
                id="mp-token"
                type={showToken ? "text" : "password"}
                value={accessToken}
                onChange={(e) => setAccessToken(e.target.value)}
                placeholder="APP_USR-..."
                className="pr-10"
              />
              <button type="button" onClick={() => setShowToken(!showToken)} className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground">
                {showToken ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
          </div>
          <div>
            <Label htmlFor="mp-public-key">Public Key (opcional — necessária para cartão)</Label>
            <Input id="mp-public-key" value={publicKey} onChange={(e) => setPublicKey(e.target.value)} placeholder="APP_USR-..." className="mt-1" />
          </div>
          <Button onClick={handleConnect} disabled={saving || !accessToken.trim()} className="w-full gap-1.5">
            {saving ? <Loader2 size={14} className="animate-spin" /> : <CheckCircle size={14} />}
            {saving ? "Validando..." : "Conectar Mercado Pago"}
          </Button>
        </div>
      )}
    </div>
  );
};

export default PaymentIntegrationConfig;
