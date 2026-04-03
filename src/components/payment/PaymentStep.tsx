import { useState, useEffect, useRef } from "react";
import { Button } from "@/components/ui/button";
import { QrCode, CreditCard, Banknote, Loader2, CheckCircle, AlertTriangle } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import PixPayment from "./PixPayment";
import CardPayment from "./CardPayment";
import { motion } from "framer-motion";

interface PaymentStepProps {
  amount: number;
  productDescription: string;
  clientName: string;
  clientPhone: string;
  appointmentId?: string;
  barbershopId?: string;
  mpPublicKey?: string;
  preSelectedMethod?: "pix" | "cartao" | "debito" | "dinheiro" | null;
  onComplete: (pedidoId: string, status: string) => void;
  onBack: () => void;
  /** When true, hides the "Dinheiro" option (e.g. advance payment required) */
  hideCash?: boolean;
  /** Whether the barbershop has an active MP integration */
  hasIntegration?: boolean;
}

type PaymentMethod = "pix" | "cartao" | "debito" | "dinheiro" | null;

const cancelPedido = async (pedidoId: string) => {
  try {
    const projectId = import.meta.env.VITE_SUPABASE_PROJECT_ID;
    await fetch(`https://${projectId}.supabase.co/functions/v1/mercadopago-cancel`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ pedido_id: pedidoId }),
    });
  } catch (err) {
    console.error("Cancel pedido error:", err);
  }
};

const PaymentStep = ({
  amount, productDescription, clientName, clientPhone, appointmentId,
  barbershopId, mpPublicKey, preSelectedMethod, onComplete, onBack,
  hideCash = false, hasIntegration = true,
}: PaymentStepProps) => {
  const { toast } = useToast();
  const [method, setMethod] = useState<PaymentMethod>(preSelectedMethod || null);
  const [loading, setLoading] = useState(false);
  const [autoTriggered, setAutoTriggered] = useState(false);
  const currentPedidoId = useRef<string | null>(null);

  const [pixData, setPixData] = useState<{
    pedidoId: string;
    pixQrCode: string | null;
    pixQrCodeText: string | null;
  } | null>(null);
  const [pixStatus, setPixStatus] = useState("pendente");
  const [dinheiroCreated, setDinheiroCreated] = useState(false);

  const noMpIntegration = !hasIntegration;
  const noPublicKey = !mpPublicKey;

  useEffect(() => {
    if (preSelectedMethod && !autoTriggered) {
      setAutoTriggered(true);
      if (preSelectedMethod === "pix" || preSelectedMethod === "dinheiro") {
        createPayment(preSelectedMethod);
      }
    }
  }, [preSelectedMethod, autoTriggered]);

  const createPayment = async (paymentMethod: PaymentMethod) => {
    if (!paymentMethod) return;
    setLoading(true);

    try {
      const projectId = import.meta.env.VITE_SUPABASE_PROJECT_ID;
      const res = await fetch(`https://${projectId}.supabase.co/functions/v1/mercadopago-payment`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          payment_method: paymentMethod,
          amount,
          product_description: productDescription,
          client_name: clientName,
          client_phone: clientPhone,
          appointment_id: appointmentId || null,
          barbershop_id: barbershopId || null,
        }),
      });

      const data = await res.json();

      if (data.error) {
        toast({ title: "Erro", description: data.error, variant: "destructive" });
        setLoading(false);
        return;
      }

      currentPedidoId.current = data.pedido_id;

      if (paymentMethod === "pix") {
        setPixData({
          pedidoId: data.pedido_id,
          pixQrCode: data.pix_qr_code,
          pixQrCodeText: data.pix_qr_code_text,
        });
      } else if (paymentMethod === "dinheiro") {
        setDinheiroCreated(true);
        onComplete(data.pedido_id, "pendente");
      }
    } catch {
      toast({ title: "Erro", description: "Falha ao processar pagamento", variant: "destructive" });
    } finally {
      setLoading(false);
    }
  };

  const handleMethodSelect = (m: PaymentMethod) => {
    setMethod(m);
    if (m === "pix" || m === "dinheiro") {
      createPayment(m);
    }
  };

  const handleChangeMethod = async () => {
    if (currentPedidoId.current) {
      await cancelPedido(currentPedidoId.current);
      currentPedidoId.current = null;
    }
    onBack();
  };

  // Method selection
  if (!method) {
    return (
      <motion.div initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }}>
        <div className="bg-card border border-border rounded-xl p-6">
          <h2 className="text-lg font-bold mb-1 flex items-center gap-2">
            <CreditCard size={20} className="text-primary" /> Forma de Pagamento
          </h2>
          <p className="text-sm text-muted-foreground mb-6">
            Valor: <span className="font-bold text-foreground">R$ {amount.toFixed(2)}</span>
          </p>

          {noMpIntegration && (
            <div className="flex items-start gap-2 p-3 mb-4 rounded-lg border border-amber-500/30 bg-amber-500/5 text-sm text-amber-700 dark:text-amber-400">
              <AlertTriangle size={16} className="mt-0.5 shrink-0" />
              <span>Pagamentos online (Pix/Cartão) indisponíveis. A barbearia ainda não configurou a integração.</span>
            </div>
          )}

          <div className="grid gap-3">
            <button
              onClick={() => handleMethodSelect("pix")}
              disabled={loading || noMpIntegration}
              className="flex items-center gap-4 p-4 rounded-xl border border-border bg-card hover:border-primary/30 transition-colors text-left disabled:opacity-40 disabled:cursor-not-allowed"
            >
              <div className="w-12 h-12 rounded-full bg-green-500/10 flex items-center justify-center">
                <QrCode className="text-green-600 dark:text-green-400" size={24} />
              </div>
              <div>
                <p className="font-semibold">Pix</p>
                <p className="text-sm text-muted-foreground">Pagamento instantâneo via QR Code</p>
              </div>
            </button>

            <button
              onClick={() => handleMethodSelect("cartao")}
              disabled={loading || noMpIntegration || noPublicKey}
              className="flex items-center gap-4 p-4 rounded-xl border border-border bg-card hover:border-primary/30 transition-colors text-left disabled:opacity-40 disabled:cursor-not-allowed"
            >
              <div className="w-12 h-12 rounded-full bg-blue-500/10 flex items-center justify-center">
                <CreditCard className="text-blue-600 dark:text-blue-400" size={24} />
              </div>
              <div>
                <p className="font-semibold">Cartão de Crédito</p>
                <p className="text-sm text-muted-foreground">
                  {noPublicKey && !noMpIntegration ? "Public Key não configurada" : "Pagamento com cartão de crédito"}
                </p>
              </div>
            </button>

            <button
              onClick={() => handleMethodSelect("debito")}
              disabled={loading || noMpIntegration || noPublicKey}
              className="flex items-center gap-4 p-4 rounded-xl border border-border bg-card hover:border-primary/30 transition-colors text-left disabled:opacity-40 disabled:cursor-not-allowed"
            >
              <div className="w-12 h-12 rounded-full bg-violet-500/10 flex items-center justify-center">
                <CreditCard className="text-violet-600 dark:text-violet-400" size={24} />
              </div>
              <div>
                <p className="font-semibold">Cartão de Débito</p>
                <p className="text-sm text-muted-foreground">
                  {noPublicKey && !noMpIntegration ? "Public Key não configurada" : "Pagamento com cartão de débito"}
                </p>
              </div>
            </button>

            {!hideCash && (
              <button
                onClick={() => handleMethodSelect("dinheiro")}
                disabled={loading}
                className="flex items-center gap-4 p-4 rounded-xl border border-border bg-card hover:border-primary/30 transition-colors text-left"
              >
                <div className="w-12 h-12 rounded-full bg-amber-500/10 flex items-center justify-center">
                  <Banknote className="text-amber-600 dark:text-amber-400" size={24} />
                </div>
                <div>
                  <p className="font-semibold">Dinheiro</p>
                  <p className="text-sm text-muted-foreground">Pagamento presencial na barbearia</p>
                </div>
              </button>
            )}
          </div>

          <Button variant="outline" onClick={onBack} className="mt-4 border-border text-foreground hover:bg-muted">
            Voltar
          </Button>
        </div>
      </motion.div>
    );
  }

  // Pix flow
  if (method === "pix") {
    if (loading) {
      return (
        <div className="bg-card border border-border rounded-xl p-6 text-center">
          <Loader2 className="animate-spin mx-auto text-primary" size={40} />
          <p className="mt-4 text-muted-foreground">Gerando código Pix...</p>
        </div>
      );
    }

    if (pixData) {
      return (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
          <div className="bg-card border border-border rounded-xl p-6">
            <h2 className="text-lg font-bold mb-4 text-center">Pagamento Pix</h2>
            <PixPayment
              pixQrCode={pixData.pixQrCode}
              pixQrCodeText={pixData.pixQrCodeText}
              pedidoId={pixData.pedidoId}
              status={pixStatus}
              onStatusChange={(s) => {
                setPixStatus(s);
                if (s === "pago") onComplete(pixData.pedidoId, "pago");
              }}
            />
            <Button variant="outline" onClick={handleChangeMethod} className="mt-4 w-full border-border text-foreground hover:bg-muted">
              Escolher outro método
            </Button>
          </div>
        </motion.div>
      );
    }
  }

  // Card flow
  if (method === "cartao" || method === "debito") {
    return (
      <motion.div initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }}>
        <div className="bg-card border border-border rounded-xl p-6">
          <h2 className="text-lg font-bold mb-4 flex items-center gap-2">
            <CreditCard size={20} className="text-primary" /> Dados do Cartão{method === "debito" ? " de Débito" : " de Crédito"}
          </h2>
          <CardPayment
            amount={amount}
            productDescription={productDescription}
            clientName={clientName}
            clientPhone={clientPhone}
            appointmentId={appointmentId}
            barbershopId={barbershopId}
            isDebit={method === "debito"}
            mpPublicKey={mpPublicKey}
            onSuccess={(id) => onComplete(id, "pago")}
            onError={(msg) => toast({ title: "Erro", description: msg, variant: "destructive" })}
          />
          <Button variant="outline" onClick={handleChangeMethod} className="mt-4 w-full border-border text-foreground hover:bg-muted">
            Escolher outro método
          </Button>
        </div>
      </motion.div>
    );
  }

  // Dinheiro flow
  if (method === "dinheiro" && dinheiroCreated) {
    return (
      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
        <div className="bg-card border border-border rounded-xl p-6 text-center space-y-4">
          <CheckCircle className="mx-auto text-amber-600 dark:text-amber-400" size={64} />
          <h3 className="text-xl font-bold">Pedido Criado!</h3>
          <p className="text-muted-foreground">
            Realize o pagamento de <span className="font-bold text-foreground">R$ {amount.toFixed(2)}</span> diretamente na barbearia.
          </p>
          <Button variant="outline" onClick={handleChangeMethod} className="mt-2 w-full border-border text-foreground hover:bg-muted">
            Escolher outro método
          </Button>
        </div>
      </motion.div>
    );
  }

  return (
    <div className="bg-card border border-border rounded-xl p-6 text-center">
      <Loader2 className="animate-spin mx-auto text-primary" size={40} />
      <p className="mt-4 text-muted-foreground">Processando...</p>
    </div>
  );
};

export default PaymentStep;
