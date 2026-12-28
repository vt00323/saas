import { useState, useEffect, useCallback } from "react";
import { useNavigate, Link, useSearchParams } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import { Store, CheckCircle2, Scissors, User, Building2, ArrowRight, QrCode, Loader2, Copy, Check, RefreshCw, Crown, X, CreditCard, Banknote } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { motion, AnimatePresence } from "framer-motion";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { savePendingBarbershopSetup } from "@/lib/pendingBarbershopSetup";
import { SOCIAL_REGISTRATION_KEY } from "@/lib/socialSignIn";

declare global {
  interface Window {
    MercadoPago: any;
  }
}

type BarbershopOption = {
  id: string;
  name: string;
  slug: string;
};

type RegisterMode = "select" | "client" | "barber";

type PlanOption = {
  id: string;
  name: string;
  price: number;
  recommended: boolean;
  limits: Record<string, unknown>;
};

const RegisterPage = () => {
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [phone, setPhone] = useState("");
  const [birthDate, setBirthDate] = useState("");
  const [askBirthDate, setAskBirthDate] = useState(false);
  const [loading, setLoading] = useState(false);
  const [mode, setMode] = useState<RegisterMode>("select");
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const redirect = searchParams.get("redirect") || "/";
  const urlMode = searchParams.get("mode");
  const selectedPlanName = searchParams.get("plan");
  const selectedPlanPrice = searchParams.get("price");
  const { toast } = useToast();
  const isSocialCompletion = searchParams.get("social") === "complete" && !!sessionStorage.getItem(SOCIAL_REGISTRATION_KEY);

  useEffect(() => {
    if (!isSocialCompletion) return;
    let mounted = true;
    const prepareRegistration = async () => {
      const { data, error } = await supabase.auth.getUser();
      if (!mounted) return;
      if (error || !data.user || data.user.id !== sessionStorage.getItem(SOCIAL_REGISTRATION_KEY)) {
        sessionStorage.removeItem(SOCIAL_REGISTRATION_KEY);
        navigate("/login", { replace: true });
        return;
      }
      setEmail(data.user.email || "");
      setFullName(data.user.user_metadata?.full_name || data.user.user_metadata?.name || "");
      if (urlMode !== "barber") setMode("client");
      toast({ title: "Complete seu cadastro", description: "Preencha os mesmos dados exigidos para concluir sua conta." });
    };
    void prepareRegistration();
    return () => { mounted = false; };
  }, [isSocialCompletion, urlMode, navigate]);

  // Barber mode: step 0 = plan selection (if no plan in URL), 1 = personal, 2 = shop, 3 = payment
  const [barberStep, setBarberStep] = useState(() => (selectedPlanName ? 1 : 0));

  // Reset plan-related state whenever URL params change (e.g. navigating back and clicking a different CTA)
  useEffect(() => {
    setChosenPlanId(null);
    setPaymentMethod("select");
    setPixQrCode(null);
    setPixQrCodeText(null);
    setPaymentId(null);
    setPaymentStatus("pending");
    setCardResult(null);
    setBarberStep(selectedPlanName ? 1 : 0);
  }, [selectedPlanName, selectedPlanPrice]);
  const [availablePlans, setAvailablePlans] = useState<PlanOption[]>([]);
  const [plansLoading, setPlansLoading] = useState(true);
  const [chosenPlanId, setChosenPlanId] = useState<string | null>(null);
  const [shopName, setShopName] = useState("");
  const [shopPhone, setShopPhone] = useState("");
  const [shopAddress, setShopAddress] = useState("");
  const [shopDescription, setShopDescription] = useState("");

  // Payment step
  const [requirePayment, setRequirePayment] = useState(false);
  const [paymentLoading, setPaymentLoading] = useState(false);
  const [pixQrCode, setPixQrCode] = useState<string | null>(null);
  const [pixQrCodeText, setPixQrCodeText] = useState<string | null>(null);
  const [paymentId, setPaymentId] = useState<string | null>(null);
  const [paymentStatus, setPaymentStatus] = useState<"pending" | "paid" | "checking">("pending");
  const [copied, setCopied] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState<"select" | "pix" | "card" | "cash">("select");
  const [saasMpPublicKey, setSaasMpPublicKey] = useState<string | null>(null);

  // Card payment fields
  const [cardNumber, setCardNumber] = useState("");
  const [cardName, setCardName] = useState("");
  const [cardExpiry, setCardExpiry] = useState("");
  const [cardCvv, setCardCvv] = useState("");
  const [cardDocType, setCardDocType] = useState("CPF");
  const [cardDocNumber, setCardDocNumber] = useState("");
  const [cardInstallments, setCardInstallments] = useState("1");
  const [cardProcessing, setCardProcessing] = useState(false);
  const [cardResult, setCardResult] = useState<"approved" | "rejected" | null>(null);

  // Barbershop selection (client mode)
  const [barbershopSearch, setBarbershopSearch] = useState("");
  const [allBarbershops, setAllBarbershops] = useState<BarbershopOption[]>([]);
  const [barbershopResults, setBarbershopResults] = useState<BarbershopOption[]>([]);
  const [selectedBarbershop, setSelectedBarbershop] = useState<BarbershopOption | null>(null);
  const [hasSearched, setHasSearched] = useState(false);

  // Pre-select barbershop from slug in URL
  const barbershopSlug = searchParams.get("barbershop");
  useEffect(() => {
    if (barbershopSlug) {
      setMode("client");
      const fetchBySlug = async () => {
        const { data } = await supabase
          .from("barbershops")
          .select("id, name, slug")
          .eq("slug", barbershopSlug)
          .eq("is_active", true)
          .is("deleted_at", null)
          .maybeSingle();
        if (data) setSelectedBarbershop(data);
      };
      fetchBySlug();
    } else if (urlMode === "barber") {
      setMode("barber");
    }
  }, [barbershopSlug, urlMode]);

  // Load available plans for barber mode
  useEffect(() => {
    const fetchPlans = async () => {
      const { data } = await supabase
        .from("plans")
        .select("id, name, price, recommended, limits")
        .eq("is_active", true)
        .order("price", { ascending: true });
      if (data) setAvailablePlans(data as PlanOption[]);
      setPlansLoading(false);
    };
    fetchPlans();
  }, []);

  // Check SaaS MP public key availability
  useEffect(() => {
    const fetchMpStatus = async () => {
      try {
        const { data, error } = await supabase.functions.invoke("saas-payment", {
          body: { action: "status" },
        });
        if (!error && data?.has_public_key && data?.public_key) {
          setSaasMpPublicKey(data.public_key);
        }
      } catch { /* silent */ }
    };
    fetchMpStatus();
  }, []);

  // Load all barbershops on mount for client mode
  useEffect(() => {
    const fetchAllBarbershops = async () => {
      const { data } = await supabase
        .from("barbershops")
        .select("id, name, slug")
        .eq("is_active", true)
        .is("deleted_at", null)
        .order("name")
        .limit(50);
      setAllBarbershops((data || []) as BarbershopOption[]);
    };
    fetchAllBarbershops();
  }, []);

  useEffect(() => {
    const checkBirthDateSetting = async () => {
      const { data } = await supabase
        .from("barbers")
        .select("ask_birth_date")
        .eq("is_active", true)
        .eq("ask_birth_date", true)
        .limit(1);
      setAskBirthDate(!!(data && data.length > 0));
    };
    checkBirthDateSetting();
  }, []);

  // Filter barbershops as user types
  useEffect(() => {
    if (!barbershopSearch.trim()) {
      setBarbershopResults(allBarbershops);
      setHasSearched(allBarbershops.length > 0);
    } else {
      const q = barbershopSearch.trim().toLowerCase();
      const filtered = allBarbershops.filter(b => b.name.toLowerCase().includes(q) || b.slug.toLowerCase().includes(q));
      setBarbershopResults(filtered);
      setHasSearched(true);
    }
  }, [barbershopSearch, allBarbershops]);

  const handleBarberStep1 = (e: React.FormEvent) => {
    e.preventDefault();
    if (password.length < 8) {
      toast({ title: "Senha muito curta", description: "A senha deve ter no mínimo 8 caracteres.", variant: "destructive" });
      return;
    }
    setBarberStep(2);
  };

  const handleBarberStep2 = async (e: React.FormEvent) => {
    e.preventDefault();
    if (shopName.trim().length < 2) {
      toast({ title: "Nome inválido", description: "O nome da barbearia deve ter pelo menos 2 caracteres.", variant: "destructive" });
      return;
    }

    const chosenPlan = chosenPlanId ? availablePlans.find(p => p.id === chosenPlanId) : null;
    const planPrice = selectedPlanPrice ? Number(selectedPlanPrice) : (chosenPlan?.price ?? 0);
    const planName = selectedPlanName || chosenPlan?.name || "Plano";
    // If plan has a price, go to payment method selection
    if (planPrice > 0) {
      setPaymentMethod("select");
      setBarberStep(3);
      return;
    }

    // No payment required, proceed to register
    const fakeEvent = { preventDefault: () => {} } as React.FormEvent;
    handleRegister(fakeEvent);
  };

  const generatePixPayment = async () => {
    const chosenPlan = chosenPlanId ? availablePlans.find(p => p.id === chosenPlanId) : null;
    const planPrice = selectedPlanPrice ? Number(selectedPlanPrice) : (chosenPlan?.price ?? 0);
    const planName = selectedPlanName || chosenPlan?.name || "Plano";
    
    setPaymentLoading(true);
    try {
      const { data, error } = await supabase.functions.invoke("saas-payment", {
        body: {
          action: "create_payment",
          plan_name: planName,
          amount: planPrice,
          payer_name: fullName,
          payer_email: email,
        },
      });

      if (error) throw new Error(error.message);
      if (data?.error) throw new Error(data.error);

      setPixQrCode(data.pix_qr_code);
      setPixQrCodeText(data.pix_qr_code_text);
      setPaymentId(data.payment_id);
      setPaymentStatus("pending");
      setPaymentMethod("pix");
    } catch (err: any) {
      toast({ title: "Erro ao gerar pagamento", description: err.message || "Tente novamente", variant: "destructive" });
      setPaymentMethod("select");
    } finally {
      setPaymentLoading(false);
    }
  };

  const handleCardPayment = async () => {
    if (!cardNumber || !cardName || !cardExpiry || !cardCvv || !cardDocNumber) return;
    if (!saasMpPublicKey) {
      toast({ title: "Erro", description: "Pagamento com cartão não disponível.", variant: "destructive" });
      return;
    }

    const chosenPlan = chosenPlanId ? availablePlans.find(p => p.id === chosenPlanId) : null;
    const planPrice = selectedPlanPrice ? Number(selectedPlanPrice) : (chosenPlan?.price ?? 0);
    const planName = selectedPlanName || chosenPlan?.name || "Plano";

    setCardProcessing(true);
    try {
      // Wait for MP SDK
      if (!window.MercadoPago) {
        throw new Error("SDK do Mercado Pago não carregou. Recarregue a página.");
      }
      const mp = new window.MercadoPago(saasMpPublicKey);
      const [expiryMonth, expiryYear] = cardExpiry.split("/");

      const tokenData = await mp.createCardToken({
        cardNumber: cardNumber.replace(/\s/g, ""),
        cardholderName: cardName,
        cardExpirationMonth: expiryMonth,
        cardExpirationYear: `20${expiryYear}`,
        securityCode: cardCvv,
        identificationType: cardDocType,
        identificationNumber: cardDocNumber,
      });

      if (!tokenData?.id) {
        throw new Error("Erro ao tokenizar cartão. Verifique os dados.");
      }

      const { data, error } = await supabase.functions.invoke("saas-payment", {
        body: {
          action: "create_card_payment",
          plan_name: planName,
          amount: planPrice,
          payer_name: fullName,
          payer_email: email,
          card_token: tokenData.id,
          installments: Number(cardInstallments),
          doc_type: cardDocType,
          doc_number: cardDocNumber,
        },
      });

      if (error) throw new Error(error.message);
      if (data?.error) throw new Error(data.error);

      if (data?.paid) {
        setCardResult("approved");
        setPaymentStatus("paid");
        toast({ title: "Pagamento aprovado!", description: "Finalizando cadastro..." });
        setTimeout(() => {
          const fakeEvent = { preventDefault: () => {} } as React.FormEvent;
          handleRegister(fakeEvent);
        }, 1500);
      } else if (data?.status === "rejected") {
        setCardResult("rejected");
        toast({ title: "Cartão recusado", description: data.status_detail || "Verifique os dados.", variant: "destructive" });
      }
    } catch (err: any) {
      toast({ title: "Erro no pagamento", description: err.message, variant: "destructive" });
    } finally {
      setCardProcessing(false);
    }
  };

  const checkPaymentStatus = useCallback(async () => {
    if (!paymentId) return;
    setPaymentStatus("checking");
    try {
      const { data, error } = await supabase.functions.invoke("saas-payment", {
        body: { action: "check_payment", payment_id: paymentId },
      });
      if (!error && data?.paid) {
        setPaymentStatus("paid");
        toast({ title: "Pagamento confirmado!", description: "Seu pagamento foi aprovado. Finalizando cadastro..." });
        setTimeout(() => {
          const fakeEvent = { preventDefault: () => {} } as React.FormEvent;
          handleRegister(fakeEvent);
        }, 1500);
      } else {
        setPaymentStatus("pending");
      }
    } catch {
      setPaymentStatus("pending");
    }
  }, [paymentId]);

  // Auto-check payment every 5 seconds when on step 3
  useEffect(() => {
    if (barberStep !== 3 || !paymentId || paymentStatus === "paid") return;
    const interval = setInterval(checkPaymentStatus, 5000);
    return () => clearInterval(interval);
  }, [barberStep, paymentId, paymentStatus, checkPaymentStatus]);

  const copyPixCode = () => {
    if (pixQrCodeText) {
      navigator.clipboard.writeText(pixQrCodeText).then(() => {
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      });
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();

    if (mode === "client" && !selectedBarbershop) {
      toast({ title: "Selecione uma barbearia", description: "Você precisa escolher a barbearia onde deseja se cadastrar.", variant: "destructive" });
      return;
    }

    if (mode === "barber" && shopName.trim().length < 2) {
      toast({ title: "Nome inválido", description: "O nome da barbearia deve ter pelo menos 2 caracteres.", variant: "destructive" });
      return;
    }

    setLoading(true);

    // Social first-time users complete the SAME fields and business/payment steps.
    // This only updates their own personal data; roles and status remain protected.
    const createOrCompleteAccount = async () => {
      if (isSocialCompletion) {
        const { data: verified, error: verifyError } = await supabase.auth.getUser();
        if (verifyError || !verified.user || verified.user.id !== sessionStorage.getItem(SOCIAL_REGISTRATION_KEY)) {
          return { data: { user: null }, error: verifyError || new Error("Sessão inválida. Entre novamente.") };
        }
        const { data, error } = await supabase.auth.updateUser({
          password,
          data: { full_name: fullName, phone: phone || undefined, birth_date: birthDate || undefined },
        });
        return { data, error };
      }
      return supabase.auth.signUp({
        email,
        password,
        options: {
          emailRedirectTo: window.location.origin,
          data: { full_name: fullName, phone: phone || undefined, birth_date: birthDate || undefined },
        },
      });
    };
    const { data: signUpData, error } = await createOrCompleteAccount();

    if (error) {
      setLoading(false);
      toast({ title: "Erro ao cadastrar", description: error.message, variant: "destructive" });
      return;
    }

    if (signUpData.user) {
      if (isSocialCompletion) {
        const { error: profileError } = await supabase.from("profiles")
          .update({ full_name: fullName, phone: phone || null, birth_date: birthDate || null })
          .eq("user_id", signUpData.user.id);
        if (profileError) {
          setLoading(false);
          toast({ title: "Não foi possível salvar os dados", description: "Tente novamente para concluir seu cadastro.", variant: "destructive" });
          return;
        }
      } else {
      // Create profile row so user appears in admin panels
      const { error: profileError } = await supabase
        .from("profiles")
        .insert({
          user_id: signUpData.user.id,
          full_name: fullName || "Sem nome",
          phone: phone || null,
          birth_date: birthDate || null,
          status: mode === "barber" && paymentMethod === "cash" ? "pending_approval" : "active",
        });

      if (profileError && !profileError.message.includes("duplicate")) {
        console.error("Error creating profile:", profileError);
      }

      }

      if (mode === "client" && selectedBarbershop) {
        const { error: linkError } = await supabase
          .from("user_barbershops")
          .insert({
            user_id: signUpData.user.id,
            barbershop_id: selectedBarbershop.id,
            role: "client",
          });

        if (linkError && !linkError.message.includes("duplicate")) {
          console.error("Error linking to barbershop:", linkError);
        }
      }

      if (mode === "barber") {
        const matchedPlan = chosenPlanId
          ? availablePlans.find((plan) => plan.id === chosenPlanId)
          : availablePlans.find((plan) => {
              const sameName = selectedPlanName ? plan.name === selectedPlanName : false;
              const samePrice = selectedPlanPrice ? Number(plan.price) === Number(selectedPlanPrice) : false;
              return sameName || samePrice;
            });

        savePendingBarbershopSetup({
          userId: signUpData.user.id,
          planId: matchedPlan?.id ?? chosenPlanId ?? null,
          selectedPlanName: selectedPlanName || matchedPlan?.name || null,
          selectedPlanPrice: selectedPlanPrice ? Number(selectedPlanPrice) : matchedPlan?.price ?? null,
          shopName: shopName.trim(),
          shopPhone: shopPhone.trim() || "",
          shopAddress: shopAddress.trim() || "",
          shopDescription: shopDescription.trim() || "",
          barberName: fullName.trim() || "Barbeiro Principal",
          barberPhone: phone.trim() || "",
          paymentMethod: paymentMethod === "select" ? "free" : paymentMethod,
        });
      }
    }

    setLoading(false);
    if (isSocialCompletion) sessionStorage.removeItem(SOCIAL_REGISTRATION_KEY);

    if (mode === "barber") {
      toast({
        title: "Conta criada!",
        description: "Estamos abrindo sua barbearia agora.",
      });
      navigate("/selecionar-barbearia");
    } else {
      toast({
        title: "Cadastro realizado!",
        description: `Cadastrado na ${selectedBarbershop?.name}. Aguarde a aprovação do administrador.`,
      });
      navigate(`/login?redirect=${encodeURIComponent(redirect)}`);
    }
  };

  const resetForm = () => {
    setFullName("");
    setEmail("");
    setPassword("");
    setPhone("");
    setBirthDate("");
    setSelectedBarbershop(null);
    setBarbershopSearch("");
    setHasSearched(false);
    setBarberStep(selectedPlanName ? 1 : 0);
    setChosenPlanId(null);
    setShopName("");
    setShopPhone("");
    setShopAddress("");
    setShopDescription("");
  };

  return (
    <div className="min-h-screen bg-background flex items-center justify-center px-6">
      <div className="w-full max-w-md">
        <Link to="/" className="block text-center text-3xl font-extrabold text-gradient-gold mb-8">
          Barber Foundry
        </Link>

        <AnimatePresence mode="wait">
          {mode === "select" ? (
            <motion.div
              key="select"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className="bg-card border border-border rounded-2xl p-8"
            >
              <h1 className="text-2xl font-bold text-center mb-2">Criar Conta</h1>
              <p className="text-sm text-muted-foreground text-center mb-8">
                Como deseja se cadastrar?
              </p>

              <div className="space-y-4">
                <button
                  onClick={() => { resetForm(); setMode("client"); }}
                  className="w-full flex items-center gap-4 p-5 rounded-xl border border-border bg-card hover:border-primary/50 hover:bg-primary/5 transition-all text-left group"
                >
                  <div className="w-12 h-12 shrink-0 rounded-full bg-primary/10 flex items-center justify-center group-hover:bg-primary/20 transition-colors">
                    <User size={22} className="text-primary" />
                  </div>
                  <div>
                    <p className="font-semibold text-foreground">Sou Cliente</p>
                    <p className="text-xs text-muted-foreground">Quero agendar horários em uma barbearia</p>
                  </div>
                </button>

                <button
                  onClick={() => { resetForm(); setMode("barber"); }}
                  className="w-full flex items-center gap-4 p-5 rounded-xl border border-border bg-card hover:border-amber-500/50 hover:bg-amber-500/5 transition-all text-left group"
                >
                  <div className="w-12 h-12 shrink-0 rounded-full bg-amber-500/10 flex items-center justify-center group-hover:bg-amber-500/20 transition-colors">
                    <Scissors size={22} className="text-amber-500" />
                  </div>
                  <div>
                    <p className="font-semibold text-foreground">Sou Barbeiro</p>
                    <p className="text-xs text-muted-foreground">Quero cadastrar minha barbearia no sistema</p>
                  </div>
                </button>
              </div>

              <p className="text-center text-sm text-muted-foreground mt-6">
                Já tem conta?{" "}
                <Link to="/login" className="text-primary hover:underline font-semibold">
                  Entrar
                </Link>
              </p>
            </motion.div>
          ) : mode === "barber" ? (
            <AnimatePresence mode="wait">
              {barberStep === 0 ? (
                <motion.div
                  key="barber-step0"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, x: -20 }}
                  className="bg-card border border-border rounded-2xl p-8"
                >
                  <button
                    onClick={() => setMode("select")}
                    type="button"
                    className="flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground transition-colors mb-4"
                  >
                    ← Voltar
                  </button>

                  <div className="text-center mb-6">
                    <h1 className="text-xl font-bold">Escolha seu Plano</h1>
                    <p className="text-sm text-muted-foreground mt-1">
                      Selecione o plano ideal para sua barbearia
                    </p>
                  </div>

                  {plansLoading ? (
                    <p className="text-center text-muted-foreground text-sm">Carregando planos...</p>
                  ) : (
                    <div className="space-y-3">
                      {availablePlans.map((plan) => {
                        const limits = (plan.limits || {}) as Record<string, unknown>;
                        const barbers = limits.barbers as number | null;
                        const barberText = barbers === null || barbers === undefined ? "Ilimitados" : `${barbers}`;
                        return (
                          <button
                            key={plan.id}
                            type="button"
                            onClick={() => {
                              setChosenPlanId(plan.id);
                              setBarberStep(1);
                            }}
                            className={`w-full text-left p-4 rounded-xl border transition-all ${
                              plan.recommended
                                ? "border-primary bg-primary/5 hover:bg-primary/10"
                                : "border-border bg-card hover:border-primary/40 hover:bg-primary/5"
                            }`}
                          >
                            <div className="flex items-center justify-between">
                              <div>
                                <div className="flex items-center gap-2">
                                  <span className="font-bold text-foreground">{plan.name}</span>
                                  {plan.recommended && (
                                    <Badge className="bg-primary text-primary-foreground text-[10px] px-1.5 py-0">
                                      <Crown className="h-2.5 w-2.5 mr-0.5" /> Top
                                    </Badge>
                                  )}
                                </div>
                                <p className="text-xs text-muted-foreground mt-0.5">
                                  {barberText} profissional(is) • {limits.whatsapp ? "WhatsApp ✓" : ""} {limits.products ? "Produtos ✓" : ""} {limits.reports ? "Relatórios ✓" : ""}
                                </p>
                              </div>
                              <span className="text-lg font-extrabold text-foreground">
                                {plan.price === 0 ? "Grátis" : `R$ ${plan.price.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}`}
                                {plan.price > 0 && <span className="text-[10px] font-normal text-muted-foreground">/mês</span>}
                              </span>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  )}

                  <p className="text-center text-sm text-muted-foreground mt-6">
                    Já tem conta?{" "}
                    <Link to="/login" className="text-primary hover:underline font-semibold">
                      Entrar
                    </Link>
                  </p>
                </motion.div>
              ) : barberStep === 1 ? (
                <motion.div
                  key="barber-step1"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, x: -20 }}
                  className="bg-card border border-border rounded-2xl p-8"
                >
                   <button
                    onClick={() => selectedPlanName ? setMode("select") : setBarberStep(0)}
                    type="button"
                    className="flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground transition-colors mb-4"
                  >
                    ← Voltar
                  </button>

                  {/* Step indicator */}
                  <div className="flex items-center gap-2 mb-6">
                    <div className="flex items-center gap-1.5">
                      <div className="w-8 h-8 rounded-full bg-amber-500 text-white flex items-center justify-center text-sm font-bold">1</div>
                      <span className="text-sm font-semibold text-foreground">Seus Dados</span>
                    </div>
                    <div className="flex-1 h-px bg-border" />
                    <div className="flex items-center gap-1.5">
                      <div className="w-8 h-8 rounded-full bg-muted text-muted-foreground flex items-center justify-center text-sm font-bold">2</div>
                      <span className="text-sm text-muted-foreground">Barbearia</span>
                    </div>
                  </div>

                  {/* Selected plan banner */}
                  {(() => {
                    const chosenPlan = chosenPlanId ? availablePlans.find(p => p.id === chosenPlanId) : null;
                    const displayName = selectedPlanName || chosenPlan?.name;
                    const displayPrice = selectedPlanPrice ? Number(selectedPlanPrice) : chosenPlan?.price;
                    if (!displayName) return null;
                    return (
                      <div className="rounded-lg border border-primary/30 bg-primary/5 p-3 mb-4 flex items-center gap-3">
                        <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center shrink-0">
                          <CheckCircle2 size={16} className="text-primary" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-semibold text-foreground">Plano: {displayName}</p>
                          {displayPrice != null && displayPrice > 0 && (
                            <p className="text-xs text-muted-foreground">
                              R$ {displayPrice.toLocaleString("pt-BR", { minimumFractionDigits: 2 })} /mês
                            </p>
                          )}
                          {displayPrice != null && displayPrice === 0 && (
                            <p className="text-xs text-muted-foreground">Plano gratuito</p>
                          )}
                        </div>
                      </div>
                    );
                  })()}

                  <div className="flex items-center gap-3 mb-6">
                    <div className="w-10 h-10 rounded-full bg-amber-500/10 flex items-center justify-center">
                      <Scissors size={20} className="text-amber-500" />
                    </div>
                    <div>
                      <h1 className="text-xl font-bold">Dados do Barbeiro</h1>
                      <p className="text-xs text-muted-foreground">
                        Crie sua conta de administrador
                      </p>
                    </div>
                  </div>

                  <form onSubmit={handleBarberStep1} className="space-y-4">
                    <div>
                      <Label htmlFor="fullName">Nome completo *</Label>
                      <Input
                        id="fullName"
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                        placeholder="Seu nome completo"
                        required
                        className="mt-1"
                      />
                    </div>
                    <div>
                      <Label htmlFor="email">E-mail *</Label>
                      <Input
                        id="email"
                        type="email"
                        readOnly={isSocialCompletion}
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="seu@email.com"
                        required
                        className="mt-1"
                      />
                    </div>
                    <div>
                      <Label htmlFor="phone">Telefone</Label>
                      <Input
                        id="phone"
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        placeholder="(11) 99999-9999"
                        className="mt-1"
                      />
                    </div>
                    <div>
                      <Label htmlFor="password">Senha *</Label>
                      <Input
                        id="password"
                        type="password"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="Mínimo 8 caracteres"
                        required
                        minLength={8}
                        className="mt-1"
                      />
                      {password.length > 0 && password.length < 8 && (
                        <p className="text-xs text-destructive mt-1">A senha deve ter no mínimo 8 caracteres</p>
                      )}
                    </div>
                    <Button
                      type="submit"
                      className="w-full bg-amber-500 hover:bg-amber-600 text-primary-foreground"
                    >
                      Próximo: Dados da Barbearia
                      <ArrowRight className="ml-2 h-4 w-4" />
                    </Button>
                  </form>

                  <p className="text-center text-sm text-muted-foreground mt-6">
                    Já tem conta?{" "}
                    <Link to="/login" className="text-primary hover:underline font-semibold">
                      Entrar
                    </Link>
                  </p>
                </motion.div>
              ) : barberStep === 2 ? (
                <motion.div
                  key="barber-step2"
                  initial={{ opacity: 0, x: 20 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -20 }}
                  className="bg-card border border-border rounded-2xl p-8"
                >
                  <button
                    onClick={() => setBarberStep(1)}
                    type="button"
                    className="flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground transition-colors mb-4"
                  >
                    ← Voltar
                  </button>

                  {/* Step indicator */}
                  <div className="flex items-center gap-2 mb-6">
                    <div className="flex items-center gap-1.5">
                      <div className="w-7 h-7 rounded-full bg-amber-500/20 text-amber-500 flex items-center justify-center text-xs font-bold">
                        <CheckCircle2 size={14} />
                      </div>
                      <span className="text-xs text-amber-500 hidden sm:inline">Dados</span>
                    </div>
                    <div className="flex-1 h-px bg-amber-500/30" />
                    <div className="flex items-center gap-1.5">
                      <div className="w-7 h-7 rounded-full bg-amber-500 text-white flex items-center justify-center text-xs font-bold">2</div>
                      <span className="text-xs font-semibold text-foreground hidden sm:inline">Barbearia</span>
                    </div>
                    {(() => {
                      const cp = chosenPlanId ? availablePlans.find(p => p.id === chosenPlanId) : null;
                      const pp = selectedPlanPrice ? Number(selectedPlanPrice) : (cp?.price ?? 0);
                      return pp > 0;
                    })() && (
                      <>
                        <div className="flex-1 h-px bg-border" />
                        <div className="flex items-center gap-1.5">
                          <div className="w-7 h-7 rounded-full bg-muted text-muted-foreground flex items-center justify-center text-xs font-bold">3</div>
                          <span className="text-xs text-muted-foreground hidden sm:inline">Pagamento</span>
                        </div>
                      </>
                    )}
                  </div>

                  <div className="flex items-center gap-3 mb-6">
                    <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center">
                      <Building2 size={20} className="text-primary" />
                    </div>
                    <div>
                      <h1 className="text-xl font-bold">Dados da Barbearia</h1>
                      <p className="text-xs text-muted-foreground">
                        Informe os dados do seu estabelecimento
                      </p>
                    </div>
                  </div>

                  <form onSubmit={handleBarberStep2} className="space-y-4">
                    <div>
                      <Label htmlFor="shopName">Nome da barbearia *</Label>
                      <Input
                        id="shopName"
                        value={shopName}
                        onChange={(e) => setShopName(e.target.value)}
                        placeholder="Ex: Barbearia Premium"
                        required
                        minLength={2}
                        className="mt-1"
                      />
                      <p className="text-xs text-muted-foreground mt-1">
                        Será usado para criar o link de agendamento
                      </p>
                    </div>
                    <div>
                      <Label htmlFor="shopPhone">Telefone / WhatsApp</Label>
                      <Input
                        id="shopPhone"
                        value={shopPhone}
                        onChange={(e) => setShopPhone(e.target.value)}
                        placeholder="(11) 99999-9999"
                        className="mt-1"
                      />
                    </div>
                    <div>
                      <Label htmlFor="shopAddress">Endereço</Label>
                      <Input
                        id="shopAddress"
                        value={shopAddress}
                        onChange={(e) => setShopAddress(e.target.value)}
                        placeholder="Rua, número, bairro, cidade"
                        className="mt-1"
                      />
                    </div>
                    <div>
                      <Label htmlFor="shopDescription">Descrição</Label>
                      <Textarea
                        id="shopDescription"
                        value={shopDescription}
                        onChange={(e) => setShopDescription(e.target.value)}
                        placeholder="Breve descrição da barbearia..."
                        className="mt-1 min-h-[60px]"
                        maxLength={300}
                      />
                    </div>

                    <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-muted-foreground">
                      <p className="font-medium text-amber-600 dark:text-amber-400 mb-1">Próximos passos:</p>
                      <ol className="list-decimal list-inside space-y-0.5">
                        {(() => {
                          const cp2 = chosenPlanId ? availablePlans.find(p => p.id === chosenPlanId) : null;
                          const pp2 = selectedPlanPrice ? Number(selectedPlanPrice) : (cp2?.price ?? 0);
                          return pp2 > 0;
                        })() ? (
                          <>
                            <li>Efetue o pagamento via PIX</li>
                            <li>Sua conta será criada automaticamente</li>
                            <li>Aguarde ativação pelo suporte</li>
                          </>
                        ) : (
                          <>
                            <li>Sua conta será criada</li>
                            <li>Faça login para criar a barbearia</li>
                            <li>Aguarde ativação pelo suporte</li>
                          </>
                        )}
                      </ol>
                    </div>

                    <Button
                      type="submit"
                      disabled={loading || paymentLoading}
                      className="w-full bg-amber-500 hover:bg-amber-600 text-primary-foreground"
                    >
                      {paymentLoading ? (
                        <><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Gerando pagamento...</>
                      ) : (() => {
                        const cp3 = chosenPlanId ? availablePlans.find(p => p.id === chosenPlanId) : null;
                        const pp3 = selectedPlanPrice ? Number(selectedPlanPrice) : (cp3?.price ?? 0);
                        return pp3 > 0;
                      })() ? (
                        <>Próximo: Pagamento <ArrowRight className="ml-2 h-4 w-4" /></>
                      ) : (
                        loading ? "Cadastrando..." : "Criar conta e barbearia"
                      )}
                    </Button>
                  </form>
                </motion.div>
              ) : barberStep === 3 ? (
                <motion.div
                  key="barber-step3"
                  initial={{ opacity: 0, x: 20 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -20 }}
                  className="bg-card border border-border rounded-2xl p-8"
                >
                  <button
                    onClick={() => {
                      if (paymentMethod !== "select") {
                        setPaymentMethod("select");
                        setPixQrCode(null);
                        setPixQrCodeText(null);
                        setPaymentId(null);
                        setCardResult(null);
                      } else {
                        setBarberStep(2);
                      }
                    }}
                    type="button"
                    className="flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground transition-colors mb-4"
                  >
                    ← Voltar
                  </button>

                  {/* Step indicator */}
                  <div className="flex items-center gap-2 mb-6">
                    <div className="flex items-center gap-1.5">
                      <div className="w-7 h-7 rounded-full bg-amber-500/20 text-amber-500 flex items-center justify-center text-xs font-bold"><CheckCircle2 size={14} /></div>
                      <span className="text-xs text-amber-500 hidden sm:inline">Dados</span>
                    </div>
                    <div className="flex-1 h-px bg-amber-500/30" />
                    <div className="flex items-center gap-1.5">
                      <div className="w-7 h-7 rounded-full bg-amber-500/20 text-amber-500 flex items-center justify-center text-xs font-bold"><CheckCircle2 size={14} /></div>
                      <span className="text-xs text-amber-500 hidden sm:inline">Barbearia</span>
                    </div>
                    <div className="flex-1 h-px bg-amber-500/30" />
                    <div className="flex items-center gap-1.5">
                      <div className="w-7 h-7 rounded-full bg-amber-500 text-white flex items-center justify-center text-xs font-bold">3</div>
                      <span className="text-xs font-semibold text-foreground hidden sm:inline">Pagamento</span>
                    </div>
                  </div>

                  {/* Plan banner */}
                  {(() => {
                    const currentPlan = chosenPlanId ? availablePlans.find((p) => p.id === chosenPlanId) : null;
                    const parsedPrice = selectedPlanPrice ? Number(selectedPlanPrice) : NaN;
                    const planDisplayPrice = Number.isFinite(parsedPrice) ? parsedPrice : (currentPlan?.price ?? 0);
                    const planDisplayName = selectedPlanName || currentPlan?.name || "Plano selecionado";
                    return (
                      <div className="rounded-lg border border-primary/30 bg-primary/5 p-3 mb-4 flex items-center justify-between">
                        <div>
                          <p className="text-sm font-semibold text-foreground">Plano: {planDisplayName}</p>
                          <p className="text-xs text-muted-foreground">Assinatura mensal</p>
                        </div>
                        <p className="text-lg font-bold text-primary">R$ {planDisplayPrice.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}</p>
                      </div>
                    );
                  })()}

                  {/* METHOD SELECTION */}
                  {paymentMethod === "select" && (
                    <div className="space-y-4">
                      <div className="flex items-center gap-3 mb-4">
                        <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center"><CreditCard size={20} className="text-primary" /></div>
                        <div><h1 className="text-xl font-bold">Forma de Pagamento</h1><p className="text-xs text-muted-foreground">Escolha como deseja pagar</p></div>
                      </div>
                      <button onClick={() => { setPaymentMethod("pix"); generatePixPayment(); }} disabled={paymentLoading} className="w-full flex items-center gap-4 p-4 rounded-xl border border-border bg-card hover:border-green-500/30 hover:bg-green-500/5 transition-all text-left">
                        <div className="w-12 h-12 rounded-full bg-green-500/10 flex items-center justify-center shrink-0"><QrCode size={24} className="text-green-600 dark:text-green-400" /></div>
                        <div><p className="font-semibold text-foreground">PIX</p><p className="text-xs text-muted-foreground">Pagamento instantâneo via QR Code</p></div>
                      </button>
                      <button onClick={() => setPaymentMethod("card")} disabled={paymentLoading || !saasMpPublicKey} className="w-full flex items-center gap-4 p-4 rounded-xl border border-border bg-card hover:border-blue-500/30 hover:bg-blue-500/5 transition-all text-left disabled:opacity-40 disabled:cursor-not-allowed">
                        <div className="w-12 h-12 rounded-full bg-blue-500/10 flex items-center justify-center shrink-0"><CreditCard size={24} className="text-blue-600 dark:text-blue-400" /></div>
                        <div><p className="font-semibold text-foreground">Cartão de Crédito</p><p className="text-xs text-muted-foreground">{!saasMpPublicKey ? "Indisponível no momento" : "Pagamento com cartão de crédito"}</p></div>
                      </button>
                      <button onClick={() => setPaymentMethod("cash")} className="w-full flex items-center gap-4 p-4 rounded-xl border border-border bg-card hover:border-amber-500/30 hover:bg-amber-500/5 transition-all text-left">
                        <div className="w-12 h-12 rounded-full bg-amber-500/10 flex items-center justify-center shrink-0"><Banknote size={24} className="text-amber-600 dark:text-amber-400" /></div>
                        <div><p className="font-semibold text-foreground">Dinheiro</p><p className="text-xs text-muted-foreground">Pagar em dinheiro — requer aprovação do dono</p></div>
                      </button>
                    </div>
                  )}

                  {/* PIX FLOW */}
                  {paymentMethod === "pix" && (
                    <div className="space-y-4">
                      <div className="flex items-center gap-3 mb-4">
                        <div className="w-10 h-10 rounded-full bg-green-500/10 flex items-center justify-center"><QrCode size={20} className="text-green-600 dark:text-green-400" /></div>
                        <div><h1 className="text-xl font-bold">Pagamento PIX</h1><p className="text-xs text-muted-foreground">Escaneie o QR Code ou copie o código</p></div>
                      </div>
                      {paymentLoading && (<div className="text-center py-8"><Loader2 className="animate-spin mx-auto text-primary" size={40} /><p className="mt-4 text-muted-foreground">Gerando código PIX...</p></div>)}
                      {!paymentLoading && pixQrCode && (
                        <>
                          <div className="flex justify-center my-4"><div className="bg-white p-4 rounded-xl shadow-sm"><img src={`data:image/png;base64,${pixQrCode}`} alt="QR Code PIX" className="w-48 h-48 sm:w-56 sm:h-56" /></div></div>
                          {pixQrCodeText && (<div className="space-y-2"><Label className="text-xs text-muted-foreground">Código PIX (Copia e Cola)</Label><div className="flex gap-2"><Input value={pixQrCodeText} readOnly className="font-mono text-xs flex-1" /><Button variant="outline" size="sm" onClick={copyPixCode} className="shrink-0 gap-1">{copied ? <Check size={14} /> : <Copy size={14} />}{copied ? "Copiado!" : "Copiar"}</Button></div></div>)}
                          <div className="mt-4 space-y-3">
                            {paymentStatus === "paid" ? (
                              <div className="rounded-lg border border-green-500/30 bg-green-500/10 p-4 flex items-center gap-3"><CheckCircle2 className="text-green-500 shrink-0" size={24} /><div><p className="font-semibold text-green-600 dark:text-green-400">Pagamento confirmado!</p><p className="text-xs text-muted-foreground">Criando sua conta automaticamente...</p></div></div>
                            ) : (
                              <>
                                <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 flex items-center gap-3"><Loader2 className="text-amber-500 shrink-0 animate-spin" size={18} /><div><p className="text-sm font-medium text-amber-600 dark:text-amber-400">Aguardando pagamento...</p><p className="text-xs text-muted-foreground">O sistema verificará automaticamente</p></div></div>
                                <Button variant="outline" size="sm" onClick={checkPaymentStatus} disabled={paymentStatus === "checking"} className="w-full gap-2">{paymentStatus === "checking" ? (<><Loader2 className="h-4 w-4 animate-spin" /> Verificando...</>) : (<><RefreshCw size={14} /> Já paguei, verificar agora</>)}</Button>
                              </>
                            )}
                          </div>
                          <p className="text-center text-xs text-muted-foreground mt-4">O QR Code expira em 30 minutos</p>
                        </>
                      )}
                    </div>
                  )}

                  {/* CARD FLOW */}
                  {paymentMethod === "card" && (
                    <div className="space-y-4">
                      <div className="flex items-center gap-3 mb-4">
                        <div className="w-10 h-10 rounded-full bg-blue-500/10 flex items-center justify-center"><CreditCard size={20} className="text-blue-600 dark:text-blue-400" /></div>
                        <div><h1 className="text-xl font-bold">Cartão de Crédito</h1><p className="text-xs text-muted-foreground">Preencha os dados do cartão</p></div>
                      </div>
                      {cardResult === "approved" ? (
                        <div className="text-center space-y-4 py-6"><CheckCircle2 className="mx-auto text-green-500" size={64} /><h3 className="text-xl font-bold text-green-600 dark:text-green-400">Pagamento Aprovado!</h3><p className="text-muted-foreground">Finalizando seu cadastro...</p></div>
                      ) : cardResult === "rejected" ? (
                        <div className="text-center space-y-4 py-6"><X className="mx-auto text-destructive" size={64} /><h3 className="text-xl font-bold text-destructive">Pagamento Recusado</h3><p className="text-muted-foreground">Verifique os dados e tente novamente.</p><Button variant="outline" onClick={() => setCardResult(null)}>Tentar Novamente</Button></div>
                      ) : (
                        <div className="space-y-4">
                          <div><Label>Número do Cartão</Label><div className="relative mt-1"><Input placeholder="0000 0000 0000 0000" value={cardNumber} onChange={(e) => { const d = e.target.value.replace(/\D/g, "").slice(0, 16); setCardNumber(d.replace(/(\d{4})/g, "$1 ").trim()); }} maxLength={19} /><CreditCard className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground" size={18} /></div></div>
                          <div><Label>Nome no Cartão</Label><Input placeholder="NOME COMPLETO" value={cardName} onChange={(e) => setCardName(e.target.value.toUpperCase())} className="mt-1" /></div>
                          <div className="grid grid-cols-2 gap-3">
                            <div><Label>Validade</Label><Input placeholder="MM/AA" value={cardExpiry} onChange={(e) => { const d = e.target.value.replace(/\D/g, "").slice(0, 4); setCardExpiry(d.length > 2 ? `${d.slice(0, 2)}/${d.slice(2)}` : d); }} maxLength={5} className="mt-1" /></div>
                            <div><Label>CVV</Label><Input placeholder="123" value={cardCvv} onChange={(e) => setCardCvv(e.target.value.replace(/\D/g, "").slice(0, 4))} maxLength={4} className="mt-1" /></div>
                          </div>
                          <div className="grid grid-cols-2 gap-3">
                            <div><Label>Tipo Documento</Label><Select value={cardDocType} onValueChange={setCardDocType}><SelectTrigger className="mt-1"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="CPF">CPF</SelectItem><SelectItem value="CNPJ">CNPJ</SelectItem></SelectContent></Select></div>
                            <div><Label>Nº Documento</Label><Input placeholder={cardDocType === "CPF" ? "000.000.000-00" : "00.000.000/0000-00"} value={cardDocNumber} onChange={(e) => setCardDocNumber(e.target.value.replace(/\D/g, ""))} className="mt-1" /></div>
                          </div>
                          <Button onClick={handleCardPayment} disabled={cardProcessing || !cardNumber || !cardName || !cardExpiry || !cardCvv || !cardDocNumber} className="w-full bg-gradient-gold text-primary-foreground hover:opacity-90">
                            {cardProcessing ? (<><Loader2 className="animate-spin mr-2" size={16} /> Processando...</>) : (() => { const cp = chosenPlanId ? availablePlans.find(p => p.id === chosenPlanId) : null; const pp = selectedPlanPrice ? Number(selectedPlanPrice) : (cp?.price ?? 0); return `Pagar R$ ${pp.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}`; })()}
                          </Button>
                        </div>
                      )}
                    </div>
                  )}

                  {/* CASH FLOW */}
                  {paymentMethod === "cash" && (
                    <div className="space-y-4">
                      <div className="flex items-center gap-3 mb-4">
                        <div className="w-10 h-10 rounded-full bg-amber-500/10 flex items-center justify-center"><Banknote size={20} className="text-amber-600 dark:text-amber-400" /></div>
                        <div><h1 className="text-xl font-bold">Pagamento em Dinheiro</h1><p className="text-xs text-muted-foreground">Seu acesso será liberado após confirmação do dono</p></div>
                      </div>

                      <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-4 space-y-2">
                        <p className="text-sm font-medium text-amber-600 dark:text-amber-400">⚠️ Atenção</p>
                        <p className="text-xs text-muted-foreground">
                          Ao escolher pagamento em dinheiro, sua barbearia será criada mas o acesso ao painel ficará <strong>bloqueado</strong> até que o dono do sistema confirme o recebimento do pagamento e libere seu acesso.
                        </p>
                      </div>

                      <div className="rounded-lg border border-border bg-card p-4 space-y-2">
                        <p className="text-sm font-semibold text-foreground">Como funciona:</p>
                        <ol className="list-decimal list-inside space-y-1 text-xs text-muted-foreground">
                          <li>Sua conta será criada agora</li>
                          <li>Entre em contato com o dono para combinar o pagamento</li>
                          <li>Após o pagamento, o dono liberará seu acesso</li>
                          <li>Você receberá acesso completo ao painel</li>
                        </ol>
                      </div>

                      <Button
                        onClick={() => {
                          localStorage.setItem("pending_cash_payment", "true");
                          const fakeEvent = { preventDefault: () => {} } as React.FormEvent;
                          handleRegister(fakeEvent);
                        }}
                        disabled={loading}
                        className="w-full bg-amber-500 hover:bg-amber-600 text-primary-foreground"
                      >
                        {loading ? (<><Loader2 className="animate-spin mr-2" size={16} /> Criando conta...</>) : "Criar conta — Pagar em Dinheiro"}
                      </Button>
                    </div>
                  )}
                </motion.div>
              ) : null}
            </AnimatePresence>
          ) : (
            <motion.div
              key="client"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className="bg-card border border-border rounded-2xl p-8"
            >
              <button
                onClick={() => setMode("select")}
                type="button"
                className="flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground transition-colors mb-4"
              >
                ← Voltar
              </button>

              <div className="flex items-center gap-3 mb-6">
                <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center">
                  <User size={20} className="text-primary" />
                </div>
                <div>
                  <h1 className="text-xl font-bold">Cadastro de Cliente</h1>
                  <p className="text-xs text-muted-foreground">
                    Crie sua conta para agendar horários
                  </p>
                </div>
              </div>

              <form onSubmit={handleRegister} className="space-y-4">
                {/* Barbershop Selection */}
                <div className="space-y-2">
                  <Label>Barbearia *</Label>
                  {selectedBarbershop ? (
                    <div className="flex items-center gap-3 p-3 rounded-xl border border-primary/30 bg-primary/5">
                      <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center shrink-0">
                        <Store className="h-5 w-5 text-primary" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="font-semibold text-foreground text-sm truncate">{selectedBarbershop.name}</p>
                        <p className="text-xs text-muted-foreground">/{selectedBarbershop.slug}</p>
                      </div>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="text-xs shrink-0"
                        onClick={() => setSelectedBarbershop(null)}
                      >
                        Trocar
                      </Button>
                    </div>
                  ) : (
                    <div className="space-y-2">
                      <Input
                        value={barbershopSearch}
                        onChange={(e) => setBarbershopSearch(e.target.value)}
                        placeholder="Filtrar barbearia pelo nome..."
                      />
                      {hasSearched && (
                        <div className="max-h-48 overflow-y-auto space-y-1 border border-border rounded-lg p-2">
                          {barbershopResults.length === 0 ? (
                            <p className="text-xs text-muted-foreground text-center py-3">
                              Nenhuma barbearia encontrada.
                            </p>
                          ) : (
                            barbershopResults.map((b, i) => (
                              <motion.button
                                key={b.id}
                                type="button"
                                initial={{ opacity: 0, y: 5 }}
                                animate={{ opacity: 1, y: 0 }}
                                transition={{ delay: i * 0.03 }}
                                onClick={() => {
                                  setSelectedBarbershop(b);
                                  setHasSearched(false);
                                  setBarbershopSearch("");
                                }}
                                className="w-full flex items-center gap-2 p-2 rounded-lg hover:bg-primary/5 transition-colors text-left"
                              >
                                <Store className="h-4 w-4 text-primary shrink-0" />
                                <div className="flex-1 min-w-0">
                                  <p className="text-sm font-medium truncate">{b.name}</p>
                                  <p className="text-xs text-muted-foreground">/{b.slug}</p>
                                </div>
                                <CheckCircle2 className="h-4 w-4 text-muted-foreground/30" />
                              </motion.button>
                            ))
                          )}
                        </div>
                      )}
                    </div>
                  )}
                </div>

                <div>
                  <Label htmlFor="fullName">Nome completo</Label>
                  <Input
                    id="fullName"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Seu nome"
                    required
                    className="mt-1"
                  />
                </div>
                <div>
                  <Label htmlFor="email">E-mail</Label>
                  <Input
                    id="email"
                    type="email"
                        readOnly={isSocialCompletion}
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="seu@email.com"
                    required
                    className="mt-1"
                  />
                </div>
                <div>
                  <Label htmlFor="phone">Telefone</Label>
                  <Input
                    id="phone"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="(11) 99999-9999"
                    className="mt-1"
                  />
                </div>
                {askBirthDate && (
                  <div>
                    <Label htmlFor="birthDate">Data de nascimento</Label>
                    <Input
                      id="birthDate"
                      type="date"
                      value={birthDate}
                      onChange={(e) => setBirthDate(e.target.value)}
                      className="mt-1"
                    />
                  </div>
                )}
                <div>
                  <Label htmlFor="password">Senha</Label>
                  <Input
                    id="password"
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Mínimo 8 caracteres"
                    required
                    minLength={8}
                    className="mt-1"
                  />
                  {password.length > 0 && password.length < 8 && (
                    <p className="text-xs text-destructive mt-1">A senha deve ter no mínimo 8 caracteres</p>
                  )}
                </div>
                <Button
                  type="submit"
                  disabled={loading || !selectedBarbershop}
                  className="w-full bg-gradient-gold text-primary-foreground hover:opacity-90"
                >
                  {loading ? "Cadastrando..." : "Criar conta"}
                </Button>
              </form>
              <p className="text-center text-sm text-muted-foreground mt-6">
                Já tem conta?{" "}
                <Link to={`/login?redirect=${encodeURIComponent(redirect)}`} className="text-primary hover:underline font-semibold">
                  Entrar
                </Link>
              </p>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
};

export default RegisterPage;
