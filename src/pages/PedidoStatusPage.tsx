import { useState, useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { CheckCircle, Clock, XCircle, AlertCircle, ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";

const statusConfig = {
  pendente: { icon: Clock, color: "text-amber-600 dark:text-amber-400", label: "Pendente", bg: "bg-amber-500/10" },
  pago: { icon: CheckCircle, color: "text-green-600 dark:text-green-400", label: "Pago", bg: "bg-green-500/10" },
  recusado: { icon: XCircle, color: "text-destructive", label: "Recusado", bg: "bg-destructive/10" },
  expirado: { icon: AlertCircle, color: "text-muted-foreground", label: "Expirado", bg: "bg-muted" },
};

const PedidoStatusPage = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const [pedido, setPedido] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  const fetchStatus = async () => {
    try {
      const projectId = import.meta.env.VITE_SUPABASE_PROJECT_ID;
      const res = await fetch(`https://${projectId}.supabase.co/functions/v1/mercadopago-status?pedido_id=${id}`);
      const data = await res.json();
      if (!data.error) setPedido(data);
    } catch { /* silent */ }
    setLoading(false);
  };

  useEffect(() => {
    fetchStatus();
  }, [id]);

  // Poll if pendente
  useEffect(() => {
    if (pedido?.status !== "pendente") return;
    const interval = setInterval(fetchStatus, 5000);
    return () => clearInterval(interval);
  }, [pedido?.status]);

  if (loading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
      </div>
    );
  }

  if (!pedido) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="text-center">
          <h1 className="text-xl font-bold">Pedido não encontrado</h1>
          <Button variant="outline" onClick={() => navigate("/")} className="mt-4">Voltar</Button>
        </div>
      </div>
    );
  }

  const config = statusConfig[pedido.status as keyof typeof statusConfig] || statusConfig.pendente;
  const Icon = config.icon;

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b border-border px-6 py-4">
        <button onClick={() => {
          const s = localStorage.getItem("tenant_slug");
          navigate(s ? `/${s}` : "/");
        }} className="flex items-center gap-2 text-muted-foreground hover:text-foreground">
          <ArrowLeft size={18} />
          <span className="text-xl font-extrabold text-gradient-gold">Barber Foundry</span>
        </button>
      </header>

      <div className="max-w-md mx-auto px-6 py-16 text-center">
        <div className={`w-24 h-24 rounded-full ${config.bg} flex items-center justify-center mx-auto mb-6`}>
          <Icon className={config.color} size={48} />
        </div>

        <h1 className="text-2xl font-bold mb-2">Status: {config.label}</h1>
        <p className="text-muted-foreground mb-8">{pedido.product_description}</p>

        <div className="bg-card border border-border rounded-xl p-6 text-left space-y-3">
          <div className="flex justify-between">
            <span className="text-muted-foreground">Valor</span>
            <span className="font-bold">R$ {Number(pedido.amount).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-muted-foreground">Método</span>
            <span className="capitalize">{pedido.payment_method}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-muted-foreground">Data</span>
            <span>{new Date(pedido.created_at).toLocaleDateString("pt-BR")}</span>
          </div>
          {pedido.paid_at && (
            <div className="flex justify-between">
              <span className="text-muted-foreground">Pago em</span>
              <span>{new Date(pedido.paid_at).toLocaleString("pt-BR")}</span>
            </div>
          )}
        </div>

        <Button variant="outline" onClick={() => {
          const s = localStorage.getItem("tenant_slug");
          navigate(s ? `/${s}` : "/");
        }} className="mt-6">
          <ArrowLeft size={16} className="mr-2" /> Voltar à Barbearia
        </Button>
      </div>
    </div>
  );
};

export default PedidoStatusPage;
