import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { CheckCircle, Copy, Clock, XCircle } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

interface PixPaymentProps {
  pixQrCode: string | null;
  pixQrCodeText: string | null;
  pedidoId: string;
  status: string;
  onStatusChange: (status: string) => void;
}

const PixPayment = ({ pixQrCode, pixQrCodeText, pedidoId, status, onStatusChange }: PixPaymentProps) => {
  const { toast } = useToast();
  const [countdown, setCountdown] = useState(30 * 60); // 30 min

  // Poll for status
  useEffect(() => {
    if (status !== "pendente") return;

    const interval = setInterval(async () => {
      try {
        const projectId = import.meta.env.VITE_SUPABASE_PROJECT_ID;
        const res = await fetch(
          `https://${projectId}.supabase.co/functions/v1/mercadopago-status?pedido_id=${pedidoId}`,
          { headers: { "Content-Type": "application/json" } }
        );
        const data = await res.json();
        if (data.status && data.status !== "pendente") {
          onStatusChange(data.status);
        }
      } catch { /* silent */ }
    }, 5000);

    return () => clearInterval(interval);
  }, [pedidoId, status, onStatusChange]);

  // Countdown
  useEffect(() => {
    if (status !== "pendente") return;
    const interval = setInterval(() => {
      setCountdown(prev => {
        if (prev <= 0) {
          onStatusChange("expirado");
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [status, onStatusChange]);

  const copyToClipboard = () => {
    if (pixQrCodeText) {
      navigator.clipboard.writeText(pixQrCodeText);
      toast({ title: "Copiado!", description: "Código Pix copiado para a área de transferência." });
    }
  };

  const minutes = Math.floor(countdown / 60);
  const seconds = countdown % 60;

  if (status === "pago") {
    return (
      <div className="text-center space-y-4">
        <CheckCircle className="mx-auto text-green-600 dark:text-green-400" size={64} />
        <h3 className="text-xl font-bold text-green-600 dark:text-green-400">Pagamento Confirmado!</h3>
        <p className="text-muted-foreground">Seu pagamento via Pix foi aprovado.</p>
      </div>
    );
  }

  if (status === "expirado") {
    return (
      <div className="text-center space-y-4">
        <XCircle className="mx-auto text-destructive" size={64} />
        <h3 className="text-xl font-bold text-destructive">Pix Expirado</h3>
        <p className="text-muted-foreground">O tempo para pagamento expirou. Tente novamente.</p>
      </div>
    );
  }

  return (
    <div className="space-y-6 text-center">
      <div className="flex items-center justify-center gap-2 text-amber-600 dark:text-amber-400">
        <Clock size={20} />
        <span className="font-mono font-bold text-lg">
          {String(minutes).padStart(2, "0")}:{String(seconds).padStart(2, "0")}
        </span>
      </div>

      {pixQrCode && (
        <div className="flex justify-center">
          <img
            src={`data:image/png;base64,${pixQrCode}`}
            alt="QR Code Pix"
            className="w-64 h-64 rounded-xl border border-border"
          />
        </div>
      )}

      {pixQrCodeText && (
        <div className="space-y-2">
          <p className="text-sm text-muted-foreground">Ou copie o código Pix:</p>
          <div className="flex items-center gap-2 bg-muted rounded-lg p-3">
            <code className="flex-1 text-xs break-all text-foreground">{pixQrCodeText}</code>
            <Button variant="outline" size="sm" onClick={copyToClipboard}>
              <Copy size={14} />
            </Button>
          </div>
        </div>
      )}

      <p className="text-sm text-muted-foreground">
        Aguardando confirmação do pagamento...
      </p>
    </div>
  );
};

export default PixPayment;
