import { useState, useEffect, useRef } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { CreditCard, CheckCircle, XCircle, Loader2 } from "lucide-react";

declare global {
  interface Window {
    MercadoPago: any;
  }
}

// Public key is now fetched dynamically per tenant — no hardcoded key

interface CardPaymentProps {
  amount: number;
  productDescription: string;
  clientName: string;
  clientPhone: string;
  appointmentId?: string;
  barbershopId?: string;
  isDebit?: boolean;
  mpPublicKey?: string;
  onSuccess: (pedidoId: string) => void;
  onError: (msg: string) => void;
}

const CardPayment = ({ amount, productDescription, clientName, clientPhone, appointmentId, barbershopId, isDebit, mpPublicKey, onSuccess, onError }: CardPaymentProps) => {
  const [cardNumber, setCardNumber] = useState("");
  const [cardName, setCardName] = useState("");
  const [expiry, setExpiry] = useState("");
  const [cvv, setCvv] = useState("");
  const [docType, setDocType] = useState("CPF");
  const [docNumber, setDocNumber] = useState("");
  const [installments, setInstallments] = useState("1");
  const [installmentOptions, setInstallmentOptions] = useState<any[]>([]);
  const [processing, setProcessing] = useState(false);
  const [result, setResult] = useState<"approved" | "rejected" | null>(null);
  const [sdkReady, setSdkReady] = useState(false);
  const mpRef = useRef<any>(null);

  useEffect(() => {
    const initMP = () => {
      if (window.MercadoPago && mpPublicKey) {
        mpRef.current = new window.MercadoPago(mpPublicKey);
        setSdkReady(true);
      }
    };

    if (window.MercadoPago) {
      initMP();
    } else {
      const interval = setInterval(() => {
        if (window.MercadoPago) {
          initMP();
          clearInterval(interval);
        }
      }, 200);
      return () => clearInterval(interval);
    }
  }, [mpPublicKey]);

  const formatCardNumber = (v: string) => {
    const d = v.replace(/\D/g, "").slice(0, 16);
    return d.replace(/(\d{4})/g, "$1 ").trim();
  };

  const formatExpiry = (v: string) => {
    const d = v.replace(/\D/g, "").slice(0, 4);
    if (d.length > 2) return `${d.slice(0, 2)}/${d.slice(2)}`;
    return d;
  };

  // Fetch installments when card number has 6+ digits
  useEffect(() => {
    const bin = cardNumber.replace(/\s/g, "").slice(0, 6);
    if (bin.length === 6 && mpRef.current) {
      mpRef.current.getInstallments({
        amount: String(amount),
        bin,
      }).then((res: any) => {
        if (res && res.length > 0) {
          setInstallmentOptions(res[0].payer_costs || []);
        }
      }).catch(() => {
        setInstallmentOptions([]);
      });
    } else {
      setInstallmentOptions([]);
    }
  }, [cardNumber, amount]);

  const handleSubmit = async () => {
    if (!cardNumber || !cardName || !expiry || !cvv || !docNumber) return;
    if (!mpPublicKey) {
      onError("Pagamento com cartão não disponível. A barbearia não configurou a integração.");
      return;
    }
    if (!mpRef.current) {
      onError("SDK do Mercado Pago não carregou. Recarregue a página.");
      return;
    }

    setProcessing(true);
    try {
      const [expiryMonth, expiryYear] = expiry.split("/");

      const tokenData = await mpRef.current.createCardToken({
        cardNumber: cardNumber.replace(/\s/g, ""),
        cardholderName: cardName,
        cardExpirationMonth: expiryMonth,
        cardExpirationYear: `20${expiryYear}`,
        securityCode: cvv,
        identificationType: docType,
        identificationNumber: docNumber,
      });

      if (!tokenData || !tokenData.id) {
        onError("Erro ao tokenizar cartão. Verifique os dados.");
        setProcessing(false);
        return;
      }

      const projectId = import.meta.env.VITE_SUPABASE_PROJECT_ID;
      const res = await fetch(`https://${projectId}.supabase.co/functions/v1/mercadopago-payment`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          payment_method: isDebit ? "debito" : "cartao",
          amount,
          product_description: productDescription,
          client_name: clientName,
          client_phone: clientPhone,
          appointment_id: appointmentId || null,
          barbershop_id: barbershopId || null,
          card_token: tokenData.id,
          installments: isDebit ? 1 : Number(installments),
        }),
      });

      const data = await res.json();

      if (data.status === "pago") {
        setResult("approved");
        onSuccess(data.pedido_id);
      } else if (data.status === "recusado") {
        setResult("rejected");
        onError(data.status_detail || "Cartão recusado");
      } else if (data.error) {
        onError(data.error);
      }
    } catch (err: any) {
      onError(err?.message || "Erro ao processar pagamento");
    } finally {
      setProcessing(false);
    }
  };

  if (result === "approved") {
    return (
      <div className="text-center space-y-4">
        <CheckCircle className="mx-auto text-green-600 dark:text-green-400" size={64} />
        <h3 className="text-xl font-bold text-green-600 dark:text-green-400">Pagamento Aprovado!</h3>
        <p className="text-muted-foreground">Seu pagamento com cartão foi aprovado.</p>
      </div>
    );
  }

  if (result === "rejected") {
    return (
      <div className="text-center space-y-4">
        <XCircle className="mx-auto text-destructive" size={64} />
        <h3 className="text-xl font-bold text-destructive">Pagamento Recusado</h3>
        <p className="text-muted-foreground">Verifique os dados do cartão e tente novamente.</p>
        <Button variant="outline" onClick={() => setResult(null)}>Tentar Novamente</Button>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {!sdkReady && (
        <p className="text-sm text-muted-foreground flex items-center gap-2">
          <Loader2 className="animate-spin" size={14} /> Carregando SDK de pagamento...
        </p>
      )}

      <div>
        <Label>Número do Cartão</Label>
        <div className="relative mt-1">
          <Input
            placeholder="0000 0000 0000 0000"
            value={cardNumber}
            onChange={(e) => setCardNumber(formatCardNumber(e.target.value))}
            maxLength={19}
          />
          <CreditCard className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground" size={18} />
        </div>
      </div>

      <div>
        <Label>Nome no Cartão</Label>
        <Input
          placeholder="NOME COMPLETO"
          value={cardName}
          onChange={(e) => setCardName(e.target.value.toUpperCase())}
          className="mt-1"
        />
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div>
          <Label>Validade</Label>
          <Input
            placeholder="MM/AA"
            value={expiry}
            onChange={(e) => setExpiry(formatExpiry(e.target.value))}
            maxLength={5}
            className="mt-1"
          />
        </div>
        <div>
          <Label>CVV</Label>
          <Input
            placeholder="123"
            value={cvv}
            onChange={(e) => setCvv(e.target.value.replace(/\D/g, "").slice(0, 4))}
            maxLength={4}
            className="mt-1"
          />
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div>
          <Label>Tipo Documento</Label>
          <Select value={docType} onValueChange={setDocType}>
            <SelectTrigger className="mt-1">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="CPF">CPF</SelectItem>
              <SelectItem value="CNPJ">CNPJ</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div>
          <Label>Nº Documento</Label>
          <Input
            placeholder={docType === "CPF" ? "000.000.000-00" : "00.000.000/0000-00"}
            value={docNumber}
            onChange={(e) => setDocNumber(e.target.value.replace(/\D/g, ""))}
            className="mt-1"
          />
        </div>
      </div>

      {!isDebit && installmentOptions.length > 1 && (
        <div>
          <Label>Parcelas</Label>
          <Select value={installments} onValueChange={setInstallments}>
            <SelectTrigger className="mt-1">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {installmentOptions.map((opt: any) => (
                <SelectItem key={opt.installments} value={String(opt.installments)}>
                  {opt.installments}x de R$ {(opt.installment_amount).toFixed(2)}
                  {opt.installments > 1 ? ` (Total: R$ ${opt.total_amount.toFixed(2)})` : ""}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      )}

      <Button
        onClick={handleSubmit}
        disabled={processing || !sdkReady || !cardNumber || !cardName || !expiry || !cvv || !docNumber}
        className="w-full bg-gradient-gold text-primary-foreground hover:opacity-90"
      >
        {processing ? <><Loader2 className="animate-spin mr-2" size={16} /> Processando...</> : `Pagar R$ ${amount.toFixed(2)}`}
      </Button>
    </div>
  );
};

export default CardPayment;
