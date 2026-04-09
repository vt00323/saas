import { useState, useEffect } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { useTheme } from "@/contexts/ThemeContext";
import {
  ArrowLeft, Sun, Moon, ShoppingCart, User, CreditCard,
  CheckCircle, Loader2, Package, ChevronRight
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { motion } from "framer-motion";
import PaymentStep from "@/components/payment/PaymentStep";

type Product = {
  id: string;
  name: string;
  description: string | null;
  price: number;
  photo_url: string | null;
  barbershop_id?: string;
};

const formatPhone = (value: string) => {
  const digits = value.replace(/\D/g, "").slice(0, 11);
  if (digits.length <= 2) return digits;
  if (digits.length <= 7) return `(${digits.slice(0, 2)}) ${digits.slice(2)}`;
  return `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7)}`;
};

const CheckoutPage = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { user } = useAuth();
  const { theme, toggleTheme } = useTheme();

  const productId = searchParams.get("product_id");
  const pedidoRetryId = searchParams.get("pedido_id");

  const [product, setProduct] = useState<Product | null>(null);
  const [loading, setLoading] = useState(true);
  const [step, setStep] = useState(1); // 1: resumo + dados, 2: pagamento, 3: sucesso
  const [shopName, setShopName] = useState(() => localStorage.getItem("tenant_name")?.trim() || "Barbearia");

  // Client data
  const [clientName, setClientName] = useState("");
  const [clientPhone, setClientPhone] = useState("");
  const [clientEmail, setClientEmail] = useState("");
  const [searchingClient, setSearchingClient] = useState(false);
  const [clientFound, setClientFound] = useState(false);
  const [foundClientPhone, setFoundClientPhone] = useState<string | null>(null);
  const [clientConfirmState, setClientConfirmState] = useState<"idle" | "asking" | "verifying" | "confirmed" | "declined">("idle");
  const [verifyDigits, setVerifyDigits] = useState("");
  const [verifyError, setVerifyError] = useState(false);

  // MP public key for card payments (multi-tenant)
  const [mpPublicKey, setMpPublicKey] = useState<string | undefined>(undefined);
  const [hasIntegration, setHasIntegration] = useState(false);

  // Result
  const [completedPedidoId, setCompletedPedidoId] = useState<string | null>(null);
  const [completedStatus, setCompletedStatus] = useState<string | null>(null);

  // Pre-fill from user profile
  useEffect(() => {
    if (!user) return;
    const fetchProfile = async () => {
      const { data } = await supabase.from("profiles").select("full_name, phone").eq("user_id", user.id).maybeSingle();
      if (data) {
        if (data.full_name) setClientName(data.full_name);
        if (data.phone) setClientPhone(formatPhone(data.phone));
      }
      if (user.email) setClientEmail(user.email);
    };
    fetchProfile();
  }, [user]);

  // Fetch product
  useEffect(() => {
    const fetchData = async () => {
      const loadShopContext = async (barbershopId?: string | null) => {
        if (!barbershopId) return;

        const [{ data: settings }, { data: shop }, { data: intResult }] = await Promise.all([
          supabase
            .from("barbershop_settings")
            .select("name")
            .eq("barbershop_id", barbershopId)
            .order("updated_at", { ascending: false })
            .limit(1)
            .maybeSingle(),
          supabase.from("barbershops").select("name").eq("id", barbershopId).maybeSingle(),
          supabase.rpc("get_public_integration_config" as any, { _barbershop_id: barbershopId, _type: "mercado_pago" }),
        ]);

        const resolvedShopName = settings?.name?.trim() || shop?.name?.trim() || "Barbearia";
        setShopName(resolvedShopName);
        localStorage.setItem("tenant_name", resolvedShopName);

        if (intResult && (intResult as any)?.configured) {
          setHasIntegration(true);
          const pk = (intResult as any)?.public_key;
          if (pk) setMpPublicKey(pk);
        }
      };

      if (pedidoRetryId) {
        // Retry: load pedido data
        const { data: pedido } = await supabase.from("pedidos").select("*").eq("id", pedidoRetryId).single();
        if (pedido) {
          setProduct({
            id: pedido.id,
            name: pedido.product_description,
            description: null,
            price: Number(pedido.amount),
            photo_url: null,
            barbershop_id: pedido.barbershop_id,
          });
          setClientName(pedido.client_name);
          setClientPhone(pedido.client_phone ? formatPhone(pedido.client_phone) : "");
          setClientEmail((pedido as any).client_email || "");
          await loadShopContext(pedido.barbershop_id);
          setStep(2); // go straight to payment
        }
        setLoading(false);
        return;
      }

      if (productId) {
        const { data: prod } = await supabase.from("products").select("id, name, description, price, photo_url, barbershop_id").eq("id", productId).single();
        if (prod) {
          setProduct(prod);
          await loadShopContext(prod.barbershop_id);
        }
      }
      setLoading(false);
    };
    fetchData();
  }, [productId, pedidoRetryId]);

  // Lookup returning client by name
  useEffect(() => {
    if (user || clientName.trim().length < 3) {
      setClientFound(false);
      setFoundClientPhone(null);
      setClientConfirmState("idle");
      return;
    }
    const timeout = setTimeout(async () => {
      if (!product?.barbershop_id) return;
      setSearchingClient(true);
      const { data } = await supabase
        .from("appointments")
        .select("guest_name, guest_phone")
        .eq("barbershop_id", product.barbershop_id)
        .ilike("guest_name", clientName.trim())
        .not("guest_phone", "is", null)
        .limit(1);
      if (data && data.length > 0 && data[0].guest_phone) {
        setFoundClientPhone(data[0].guest_phone);
        setClientFound(true);
        setClientConfirmState("asking");
      } else {
        setClientFound(false);
        setFoundClientPhone(null);
        setClientConfirmState("idle");
      }
      setSearchingClient(false);
    }, 500);
    return () => clearTimeout(timeout);
  }, [clientName, user]);

  const handlePaymentComplete = (pedidoId: string, status: string) => {
    setCompletedPedidoId(pedidoId);
    setCompletedStatus(status);
    setStep(3);
  };

  const initials = shopName.split(" ").map(w => w[0]).join("").slice(0, 2).toUpperCase();

  if (loading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <Loader2 className="animate-spin text-primary" size={32} />
      </div>
    );
  }

  if (!product) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="text-center">
          <Package size={48} className="mx-auto text-muted-foreground mb-4" />
          <h1 className="text-xl font-bold mb-2">Produto não encontrado</h1>
          <Button variant="outline" onClick={() => {
            const s = localStorage.getItem("tenant_slug");
            navigate(s ? `/${s}/produtos` : "/");
          }} className="mt-4">Voltar aos Produtos</Button>
        </div>
      </div>
    );
  }

  const totalSteps = 3;

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="sticky top-0 z-50 bg-card/90 backdrop-blur-xl border-b border-border">
        <div className="max-w-2xl mx-auto px-4 py-3 flex items-center justify-between">
          <button
            onClick={() => {
              if (step > 1 && step < 3) setStep(step - 1);
              else {
                const s = localStorage.getItem("tenant_slug");
                navigate(s ? `/${s}/produtos` : "/");
              }
            }}
            className="flex items-center gap-2 text-muted-foreground hover:text-foreground transition-colors"
          >
            <ArrowLeft size={18} />
            <span className="font-bold text-foreground">{step < 3 ? "Voltar" : shopName}</span>
          </button>
          <button
            onClick={toggleTheme}
            className="p-2 rounded-lg border border-border hover:bg-secondary/50 transition-colors"
          >
            {theme === "dark" ? <Sun size={18} /> : <Moon size={18} />}
          </button>
        </div>
      </header>

      <div className="max-w-2xl mx-auto px-4 py-8">
        {/* Progress */}
        <div className="flex gap-2 mb-8">
          {Array.from({ length: totalSteps }, (_, i) => i + 1).map(s => (
            <div key={s} className={`h-1.5 flex-1 rounded-full transition-colors ${step >= s ? "bg-gradient-gold" : "bg-muted"}`} />
          ))}
        </div>

        {/* Step 1: Product Summary + Client Data */}
        {step === 1 && (
          <motion.div initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} className="space-y-6">
            {/* Product Card */}
            <div className="bg-card border border-border rounded-xl overflow-hidden">
              <div className="flex gap-4 p-4">
                <div className="w-20 h-20 rounded-lg bg-secondary/30 flex items-center justify-center shrink-0 overflow-hidden">
                  {product.photo_url ? (
                    <img src={product.photo_url} alt={product.name} className="w-full h-full object-cover" />
                  ) : (
                    <Package size={28} className="text-muted-foreground/30" />
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <h2 className="font-bold text-base">{product.name}</h2>
                  {product.description && <p className="text-sm text-muted-foreground mt-0.5 line-clamp-2">{product.description}</p>}
                  <p className="text-xl font-extrabold text-primary mt-2">R$ {Number(product.price).toFixed(2)}</p>
                </div>
              </div>
            </div>

            {/* Client Data */}
            <div className="bg-card border border-border rounded-xl p-6">
              <h2 className="text-lg font-bold mb-1 flex items-center gap-2">
                <User size={20} className="text-primary" /> Seus Dados
              </h2>
              <p className="text-sm text-muted-foreground mb-6">
                Informe seus dados para finalizar a compra. Não é necessário criar conta.
              </p>

              <div className="space-y-4">
                <div>
                  <Label htmlFor="clientName">Nome completo *</Label>
                  <Input
                    id="clientName"
                    placeholder="Seu nome"
                    value={clientName}
                    onChange={(e) => { setClientName(e.target.value); setClientFound(false); setFoundClientPhone(null); setClientConfirmState("idle"); setClientPhone(""); setVerifyDigits(""); setVerifyError(false); }}
                    className="mt-1"
                  />
                  {searchingClient && <p className="text-xs text-muted-foreground mt-1">Buscando cliente...</p>}
                </div>

                {/* Client identification block */}
                {clientConfirmState === "asking" && foundClientPhone && (
                  <motion.div initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} className="p-4 rounded-lg border border-border bg-card text-card-foreground space-y-4">
                    <p className="text-sm font-medium">Encontramos um cadastro com esse nome. Este é você?</p>
                    <div className="flex flex-col gap-2">
                      <Button
                        onClick={() => {
                          setClientConfirmState("verifying");
                          setVerifyDigits("");
                          setVerifyError(false);
                        }}
                      >
                        Sim, sou eu
                      </Button>
                      <Button
                        variant="outline"
                        onClick={() => {
                          setClientConfirmState("declined");
                          setFoundClientPhone(null);
                          setClientPhone("");
                        }}
                      >
                        Não, sou outra pessoa
                      </Button>
                    </div>
                  </motion.div>
                )}

                {clientConfirmState === "verifying" && foundClientPhone && (
                  <motion.div initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} className="p-4 rounded-lg border border-border bg-card text-card-foreground space-y-4">
                    <p className="text-sm font-medium">Para confirmar sua identidade, digite os últimos 3 dígitos do seu WhatsApp.</p>
                    <div className="flex items-center justify-center gap-2">
                      <Input
                        type="tel"
                        maxLength={3}
                        placeholder="000"
                        value={verifyDigits}
                        onChange={(e) => { setVerifyDigits(e.target.value.replace(/\D/g, "").slice(0, 3)); setVerifyError(false); }}
                        className="w-24 text-center tracking-widest"
                      />
                      <Button
                        size="sm"
                        disabled={verifyDigits.length < 3}
                        onClick={() => {
                          const last3 = foundClientPhone!.replace(/\D/g, "").slice(-3);
                          if (verifyDigits === last3) {
                            setClientPhone(formatPhone(foundClientPhone!));
                            setClientConfirmState("confirmed");
                          } else {
                            setVerifyError(true);
                          }
                        }}
                      >
                        Confirmar
                      </Button>
                    </div>
                    {verifyError && (
                      <div className="space-y-1">
                        <p className="text-xs text-destructive">Dígitos incorretos. Tente novamente.</p>
                        <button
                          type="button"
                          className="text-xs text-primary hover:underline"
                          onClick={() => {
                            setClientConfirmState("declined");
                            setFoundClientPhone(null);
                            setClientPhone("");
                            setVerifyDigits("");
                            setVerifyError(false);
                          }}
                        >
                          Continuar como novo cliente
                        </button>
                      </div>
                    )}
                  </motion.div>
                )}

                {clientConfirmState === "confirmed" && (
                  <p className="text-xs text-emerald-600 dark:text-emerald-400">✓ Cliente identificado! WhatsApp preenchido.</p>
                )}

                <div>
                  <Label htmlFor="clientPhone">WhatsApp *</Label>
                  <Input
                    id="clientPhone"
                    placeholder="(11) 99999-9999"
                    value={clientPhone}
                    onChange={(e) => setClientPhone(formatPhone(e.target.value))}
                    maxLength={15}
                    className="mt-1"
                  />
                </div>

                <div>
                  <Label htmlFor="clientEmail">E-mail (opcional)</Label>
                  <Input
                    id="clientEmail"
                    type="email"
                    placeholder="seu@email.com"
                    value={clientEmail}
                    onChange={(e) => setClientEmail(e.target.value)}
                    className="mt-1"
                  />
                </div>
              </div>

              <div className="flex gap-3 mt-6">
                <Button variant="outline" onClick={() => {
                  const s = localStorage.getItem("tenant_slug");
                  navigate(s ? `/${s}/produtos` : "/");
                }} className="flex-1 border-border text-foreground hover:bg-muted">
                  Cancelar
                </Button>
                <Button
                  onClick={() => setStep(2)}
                  disabled={!clientName.trim() || !clientPhone.trim()}
                  className="flex-1 bg-gradient-gold text-primary-foreground hover:opacity-90 gap-2"
                >
                  Ir para Pagamento <ChevronRight size={16} />
                </Button>
              </div>
            </div>
          </motion.div>
        )}

        {/* Step 2: Payment */}
        {step === 2 && (
          <motion.div initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} className="space-y-4">
            {/* Order summary mini */}
            <div className="bg-card border border-border rounded-xl p-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <ShoppingCart size={18} className="text-primary" />
                  <div>
                    <p className="font-semibold text-sm">{product.name}</p>
                    <p className="text-xs text-muted-foreground">{clientName} · {clientPhone}</p>
                  </div>
                </div>
                <p className="font-bold text-primary">R$ {Number(product.price).toFixed(2)}</p>
              </div>
            </div>

            <PaymentStep
              amount={Number(product.price)}
              productDescription={product.name}
              clientName={clientName}
              clientPhone={clientPhone}
              barbershopId={product.barbershop_id}
              mpPublicKey={mpPublicKey}
              hasIntegration={hasIntegration}
              onComplete={handlePaymentComplete}
              onBack={() => setStep(1)}
            />
          </motion.div>
        )}

        {/* Step 3: Success */}
        {step === 3 && (
          <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }}>
            <div className="bg-card border border-border rounded-xl p-8 text-center space-y-6">
              <div className={`w-24 h-24 rounded-full mx-auto flex items-center justify-center ${
                completedStatus === "pago" ? "bg-green-500/10" : "bg-amber-500/10"
              }`}>
                <CheckCircle size={48} className={
                  completedStatus === "pago" ? "text-green-600 dark:text-green-400" : "text-amber-600 dark:text-amber-400"
                } />
              </div>

              <div>
                <h2 className="text-2xl font-extrabold mb-2">
                  {completedStatus === "pago" ? "Pagamento Confirmado!" : "Pedido Criado!"}
                </h2>
                <p className="text-muted-foreground">
                  {completedStatus === "pago"
                    ? "Seu pagamento foi processado com sucesso."
                    : "Seu pedido foi registrado e aguarda pagamento."
                  }
                </p>
              </div>

              <div className="bg-secondary/30 rounded-xl p-4 text-left space-y-2">
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">Produto</span>
                  <span className="font-semibold">{product.name}</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">Valor</span>
                  <span className="font-bold text-primary">R$ {Number(product.price).toFixed(2)}</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">Cliente</span>
                  <span>{clientName}</span>
                </div>
              </div>

              <div className="flex flex-col gap-3">
                {completedPedidoId && (
                  <Button
                    onClick={() => navigate(`/pedido/${completedPedidoId}`)}
                    className="bg-gradient-gold text-primary-foreground hover:opacity-90 gap-2"
                  >
                    <ShoppingCart size={16} /> Acompanhar Pedido
                  </Button>
                )}
                <Button variant="outline" onClick={() => {
                  const s = localStorage.getItem("tenant_slug");
                  navigate(s ? `/${s}` : "/");
                }} className="border-border text-foreground hover:bg-muted gap-2">
                  <ArrowLeft size={16} /> Voltar à Barbearia
                </Button>
              </div>
            </div>
          </motion.div>
        )}
      </div>
    </div>
  );
};

export default CheckoutPage;
