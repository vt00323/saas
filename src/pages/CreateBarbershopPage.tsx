import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { useTenant } from "@/contexts/TenantContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { Store, ArrowLeft, AlertTriangle, Scissors, Building2, Check, X, Crown } from "lucide-react";
import { toast } from "sonner";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import { Badge } from "@/components/ui/badge";

type PlanOption = {
  id: string;
  name: string;
  price: number;
  recommended: boolean;
  limits: Record<string, unknown>;
};

const CreateBarbershopPage = () => {
  const { user, loading: authLoading } = useAuth();
  const { setTenant } = useTenant();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!authLoading && !user) {
      navigate("/login", { replace: true });
    }
  }, [user, authLoading, navigate]);

  // Plan selection
  const [plans, setPlans] = useState<PlanOption[]>([]);
  const [selectedPlan, setSelectedPlan] = useState<PlanOption | null>(null);
  const [plansLoading, setPlansLoading] = useState(true);

  // Barbershop info
  const [shopName, setShopName] = useState("");
  const [shopAddress, setShopAddress] = useState("");
  const [shopPhone, setShopPhone] = useState("");
  const [shopDescription, setShopDescription] = useState("");

  // Barber info
  const [barberName, setBarberName] = useState("");
  const [barberPhone, setBarberPhone] = useState("");
  const [barberBio, setBarberBio] = useState("");

  // Load plans
  useEffect(() => {
    const fetchPlans = async () => {
      const { data } = await supabase
        .from("plans")
        .select("id, name, price, recommended, limits")
        .eq("is_active", true)
        .order("price", { ascending: true });
      if (data) {
        setPlans(data as PlanOption[]);
      }
      setPlansLoading(false);
    };
    fetchPlans();
  }, []);

  const buildFeatures = (limits: Record<string, unknown>) => {
    const barbers = limits.barbers as number | null;
    const barberText =
      barbers === null || barbers === undefined
        ? "Profissionais ilimitados"
        : barbers === 1
          ? "1 profissional"
          : `${barbers} profissionais`;

    return [
      { text: barberText, included: true },
      { text: "Notificações WhatsApp", included: !!limits.whatsapp },
      { text: "Produtos e comandas", included: !!limits.products },
      { text: "Galeria de cortes", included: !!limits.gallery },
      { text: "Relatórios completos", included: !!limits.reports },
    ];
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    if (!selectedPlan) {
      toast.error("Selecione um plano antes de continuar");
      return;
    }
    if (shopName.trim().length < 2) {
      toast.error("Nome da barbearia deve ter pelo menos 2 caracteres");
      return;
    }
    if (barberName.trim().length < 2) {
      toast.error("Nome do barbeiro deve ter pelo menos 2 caracteres");
      return;
    }

    setLoading(true);
    const isCashPayment = localStorage.getItem("pending_cash_payment") === "true";
    try {
      const { data: result, error: createErr } = await supabase.rpc("create_barbershop" as any, {
        _name: shopName.trim(),
        _plan_id: selectedPlan.id,
      });
      if (createErr) throw createErr;

      const barbershop = result as any;

      if (shopAddress || shopPhone || shopDescription) {
        await supabase
          .from("barbershop_settings")
          .update({
            address: shopAddress.trim() || null,
            phone: shopPhone.trim() || null,
            description: shopDescription.trim() || null,
          })
          .eq("barbershop_id", barbershop.id);
      }

      await supabase.from("barbers").insert({
        barbershop_id: barbershop.id,
        name: barberName.trim(),
        phone: barberPhone.trim() || null,
        bio: barberBio.trim() || null,
        is_active: true,
        is_available: true,
      });

      // If cash payment, set barbershop to pending_approval
      if (isCashPayment) {
        await supabase
          .from("barbershops")
          .update({ status: "pending_approval" })
          .eq("id", barbershop.id);
        localStorage.removeItem("pending_cash_payment");
      }

      setTenant(barbershop.id, barbershop.slug, barbershop.name);
      toast.success(
        isCashPayment
          ? "Barbearia criada! Aguarde a aprovação do dono após o pagamento em dinheiro."
          : "Barbearia criada! Aguarde a aprovação do suporte para acessar o painel."
      );
      navigate("/admin");
    } catch (err: any) {
      toast.error(err.message || "Erro ao criar barbearia");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-background flex items-center justify-center px-6 py-8">
      <div className="w-full max-w-2xl">
        <Link to="/selecionar-barbearia" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground mb-6">
          <ArrowLeft className="h-4 w-4" /> Voltar
        </Link>

        {/* Step 1: Plan Selection */}
        {!selectedPlan ? (
          <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
            <div className="text-center mb-6">
              <h1 className="text-2xl font-bold">Escolha seu Plano</h1>
              <p className="text-sm text-muted-foreground mt-1">
                Selecione o plano ideal para sua barbearia
              </p>
            </div>

            {plansLoading ? (
              <p className="text-center text-muted-foreground">Carregando planos...</p>
            ) : (
              <div className={`grid gap-4 ${plans.length <= 2 ? "grid-cols-1 sm:grid-cols-2 max-w-lg mx-auto" : "grid-cols-1 sm:grid-cols-2 lg:grid-cols-3"}`}>
                {plans.map((plan, i) => {
                  const features = buildFeatures((plan.limits as Record<string, unknown>) || {});
                  return (
                    <motion.button
                      key={plan.id}
                      type="button"
                      initial={{ opacity: 0, y: 15 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: i * 0.08 }}
                      onClick={() => setSelectedPlan(plan)}
                      className={`relative text-left p-5 rounded-xl border transition-all ${
                        plan.recommended
                          ? "border-primary bg-primary/5 hover:bg-primary/10 shadow-md"
                          : "border-border bg-card hover:border-primary/40 hover:bg-primary/5"
                      }`}
                    >
                      {plan.recommended && (
                        <Badge className="absolute -top-2.5 right-3 bg-primary text-primary-foreground text-[10px]">
                          <Crown className="h-3 w-3 mr-1" />
                          Recomendado
                        </Badge>
                      )}
                      <h3 className="font-bold text-foreground">{plan.name}</h3>
                      <p className="text-xl font-extrabold text-foreground mt-1">
                        {plan.price === 0 ? "Grátis" : `R$ ${plan.price.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}`}
                        {plan.price > 0 && <span className="text-xs font-normal text-muted-foreground">/mês</span>}
                      </p>
                      <ul className="mt-3 space-y-1.5">
                        {features.map((f, j) => (
                          <li key={j} className="flex items-center gap-1.5 text-xs">
                            {f.included ? (
                              <Check size={12} className="text-primary shrink-0" />
                            ) : (
                              <X size={12} className="text-muted-foreground/40 shrink-0" />
                            )}
                            <span className={f.included ? "text-foreground" : "text-muted-foreground/50"}>{f.text}</span>
                          </li>
                        ))}
                      </ul>
                    </motion.button>
                  );
                })}
              </div>
            )}
          </motion.div>
        ) : (
          /* Step 2: Barbershop + Barber form */
          <Card className="p-8">
            <div className="flex items-center justify-between mb-4">
              <button
                type="button"
                onClick={() => setSelectedPlan(null)}
                className="flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground transition-colors"
              >
                ← Trocar plano
              </button>
              <Badge variant="outline" className="text-xs">
                {selectedPlan.name} — {selectedPlan.price === 0 ? "Grátis" : `R$ ${selectedPlan.price.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}/mês`}
              </Badge>
            </div>

            <div className="flex items-center gap-3 mb-6">
              <div className="w-12 h-12 rounded-full bg-primary/10 flex items-center justify-center">
                <Store className="h-6 w-6 text-primary" />
              </div>
              <div>
                <h1 className="text-xl font-bold">Criar Barbearia</h1>
                <p className="text-xs text-muted-foreground">
                  Preencha os dados da barbearia e do barbeiro principal
                </p>
              </div>
            </div>

            <div className="rounded-lg border border-yellow-500/30 bg-yellow-500/10 p-4 mb-6 flex items-start gap-3">
              <AlertTriangle className="h-5 w-5 text-yellow-500 shrink-0 mt-0.5" />
              <div>
                <p className="text-sm font-medium text-yellow-600 dark:text-yellow-400">Ativação necessária</p>
                <p className="text-xs text-muted-foreground mt-1">
                  Após criar sua barbearia, será necessário entrar em contato com o suporte para ativar sua conta e liberar o acesso completo ao sistema.
                </p>
              </div>
            </div>

            <form onSubmit={handleCreate} className="space-y-6">
              {/* Barbershop Section */}
              <div className="space-y-4">
                <div className="flex items-center gap-2 text-sm font-semibold text-foreground">
                  <Building2 className="h-4 w-4 text-primary" />
                  Dados da Barbearia
                </div>
                <div>
                  <Label htmlFor="shopName">Nome da barbearia *</Label>
                  <Input id="shopName" value={shopName} onChange={(e) => setShopName(e.target.value)} placeholder="Ex: Barbearia Premium" required minLength={2} className="mt-1" />
                  <p className="text-xs text-muted-foreground mt-1">Será usado para criar o link de agendamento</p>
                </div>
                <div>
                  <Label htmlFor="shopPhone">Telefone / WhatsApp</Label>
                  <Input id="shopPhone" value={shopPhone} onChange={(e) => setShopPhone(e.target.value)} placeholder="(11) 99999-9999" className="mt-1" />
                </div>
                <div>
                  <Label htmlFor="shopAddress">Endereço</Label>
                  <Input id="shopAddress" value={shopAddress} onChange={(e) => setShopAddress(e.target.value)} placeholder="Rua, número, bairro, cidade" className="mt-1" />
                </div>
                <div>
                  <Label htmlFor="shopDescription">Descrição</Label>
                  <Textarea id="shopDescription" value={shopDescription} onChange={(e) => setShopDescription(e.target.value)} placeholder="Breve descrição da barbearia..." className="mt-1 min-h-[60px]" maxLength={300} />
                </div>
              </div>

              <div className="border-t border-border" />

              {/* Barber Section */}
              <div className="space-y-4">
                <div className="flex items-center gap-2 text-sm font-semibold text-foreground">
                  <Scissors className="h-4 w-4 text-amber-500" />
                  Dados do Barbeiro Principal
                </div>
                <div>
                  <Label htmlFor="barberName">Nome do barbeiro *</Label>
                  <Input id="barberName" value={barberName} onChange={(e) => setBarberName(e.target.value)} placeholder="Seu nome profissional" required minLength={2} className="mt-1" />
                </div>
                <div>
                  <Label htmlFor="barberPhone">Telefone do barbeiro</Label>
                  <Input id="barberPhone" value={barberPhone} onChange={(e) => setBarberPhone(e.target.value)} placeholder="(11) 99999-9999" className="mt-1" />
                </div>
                <div>
                  <Label htmlFor="barberBio">Bio / Especialidades</Label>
                  <Textarea id="barberBio" value={barberBio} onChange={(e) => setBarberBio(e.target.value)} placeholder="Ex: Especialista em cortes modernos e barba..." className="mt-1 min-h-[60px]" maxLength={300} />
                </div>
              </div>

              <Button type="submit" disabled={loading} className="w-full">
                {loading ? "Criando..." : "Criar barbearia"}
              </Button>
            </form>
          </Card>
        )}
      </div>
    </div>
  );
};

export default CreateBarbershopPage;
