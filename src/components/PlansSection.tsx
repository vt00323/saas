import { motion } from "framer-motion";
import { Check, X, HelpCircle } from "lucide-react";
import { Link } from "react-router-dom";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";

type PlanLimits = {
  barbers?: number | null;
  services?: number | null;
  whatsapp?: boolean;
  gallery?: boolean;
  products?: boolean;
  reports?: boolean;
  recurring_appointments?: boolean;
};

type PublicPlan = {
  name: string;
  price: number;
  recommended: boolean;
  limits: PlanLimits;
  has_trial?: boolean;
};

const buildFeatures = (limits: PlanLimits) => {
  const barberText =
    limits.barbers === null || limits.barbers === undefined
      ? "Profissionais ilimitados"
      : limits.barbers === 1
        ? "1 profissional"
        : `${limits.barbers} profissionais`;

  return [
    { text: "Agenda online ilimitada", included: true },
    { text: barberText, included: true },
    { text: "Cadastro de clientes", included: true },
    { text: "Serviços e preços", included: true },
    { text: "Relatórios " + (limits.reports ? "completos" : "essenciais"), included: true },
    { text: "Notificações WhatsApp", included: !!limits.whatsapp },
    { text: "Comandas e produtos", included: !!limits.products },
    { text: "Galeria de cortes", included: !!limits.gallery },
    { text: "Agendamento recorrente", included: !!limits.recurring_appointments },
  ];
};

const PlansSection = () => {
  const [plans, setPlans] = useState<PublicPlan[]>([]);
  const [settings, setSettings] = useState<Record<string, any>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchData = async () => {
    setLoading(true);
    setError(null);
    try {
      const [plansRes, settingsRes] = await Promise.all([
        supabase.rpc("get_public_plans" as any),
        supabase.rpc("get_public_billing_config" as any),
      ]);
      if (plansRes.error) throw plansRes.error;
      if (plansRes.data && Array.isArray(plansRes.data)) {
        setPlans(plansRes.data as PublicPlan[]);
      } else {
        setPlans([]);
      }
      if (settingsRes.data && typeof settingsRes.data === "object") {
        setSettings(settingsRes.data as Record<string, any>);
      }
    } catch (e: any) {
      setError(e?.message || "Não foi possível carregar os planos.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const freeTrialEnabled = settings.free_trial_enabled === true;
  const ctaText = settings.homepage_cta_text || "Começar Agora";

  const visiblePlans = plans.filter((plan) => freeTrialEnabled || Number(plan.price) > 0);

  return (
    <section id="planos" className="py-20 sm:py-28 px-4 sm:px-6 border-t border-border/60">
      <div className="max-w-6xl mx-auto">
        <div className="max-w-2xl mb-12 sm:mb-16">
          <p className="text-xs sm:text-sm font-semibold tracking-[0.18em] uppercase text-primary mb-4">
            Planos
          </p>
          <h2 className="font-display text-3xl sm:text-4xl md:text-5xl font-semibold leading-tight mb-4">
            Escolha o plano ideal para o seu momento.
          </h2>
          <p className="text-base text-muted-foreground leading-relaxed">
            {freeTrialEnabled
              ? "Teste grátis por tempo limitado. Cancele quando quiser, sem multas."
              : "Comece hoje mesmo. Cancele quando quiser, sem multas."}
          </p>
          <p className="text-xs text-muted-foreground/70 mt-3 flex items-center gap-1.5">
            <HelpCircle size={13} /> Dúvida sobre qual plano? Fale com a gente pelo WhatsApp.
          </p>
        </div>

        {loading && (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5 sm:gap-6 max-w-5xl mx-auto">
            {[0, 1, 2].map((i) => (
              <Card key={i} className="bg-card/60 border-border/70 p-6 sm:p-8">
                <Skeleton className="h-6 w-1/2 mb-4" />
                <Skeleton className="h-8 w-1/3 mb-6" />
                <div className="space-y-2 mb-6">
                  {[0, 1, 2, 3, 4].map((j) => (
                    <Skeleton key={j} className="h-4 w-full" />
                  ))}
                </div>
                <Skeleton className="h-10 w-full" />
              </Card>
            ))}
          </div>
        )}

        {!loading && error && (
          <div className="max-w-md mx-auto text-center bg-card border border-border/70 rounded-xl p-8">
            <p className="text-sm text-muted-foreground mb-4">{error}</p>
            <Button variant="outline" onClick={fetchData}>Tentar novamente</Button>
          </div>
        )}

        {!loading && !error && visiblePlans.length === 0 && (
          <div className="max-w-md mx-auto text-center bg-card border border-border/70 rounded-xl p-8">
            <p className="text-sm text-muted-foreground">Nenhum plano disponível no momento.</p>
          </div>
        )}

        {!loading && !error && visiblePlans.length > 0 && (
          <div className={`grid grid-cols-1 gap-5 sm:gap-6 md:gap-8 max-w-5xl mx-auto ${
            visiblePlans.length === 1 ? "sm:grid-cols-1 max-w-md" :
            visiblePlans.length === 2 ? "sm:grid-cols-2 max-w-3xl" :
            visiblePlans.length === 3 ? "sm:grid-cols-3" : "sm:grid-cols-2 lg:grid-cols-4"
          }`}>
            {visiblePlans.map((plan, i) => {
              const features = buildFeatures(plan.limits || {});
              return (
                <motion.div
                  key={i}
                  initial={{ opacity: 0, y: 16 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, margin: "-60px" }}
                  transition={{ delay: i * 0.06, duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
                >
                  <Card className={`h-full flex flex-col ${
                    plan.recommended
                      ? "border-primary shadow-[0_0_40px_-12px_hsl(var(--primary)/0.35)]"
                      : "border-border/70"
                  }`}>
                    <CardContent className="p-6 sm:p-8 flex flex-col h-full">
                      {plan.recommended && (
                        <span className="self-start mb-4 px-3 py-1 text-[10px] sm:text-xs font-bold rounded-full bg-primary text-primary-foreground uppercase tracking-wider">
                          Recomendado
                        </span>
                      )}
                      <h3 className="text-lg font-bold mb-1">{plan.name}</h3>
                      <div className="mb-4">
                        <span className="text-3xl font-extrabold">
                          {Number(plan.price) === 0 ? "Grátis" : `R$ ${Number(plan.price).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`}
                        </span>
                        {Number(plan.price) > 0 && <span className="text-xs text-muted-foreground">/mês</span>}
                      </div>
                      {freeTrialEnabled && plan.has_trial && (
                        <span className="inline-block px-2 py-0.5 text-[10px] font-semibold rounded-full bg-green-500/10 text-green-600 dark:text-green-400 border border-green-500/20 mb-4 w-fit">
                          Teste grátis disponível
                        </span>
                      )}
                      <ul className="space-y-2 mb-6 flex-1">
                        {features.map((f, j) => (
                          <li key={j} className="flex items-start gap-2 text-sm">
                            {f.included ? (
                              <Check size={15} className="text-primary flex-shrink-0 mt-0.5" />
                            ) : (
                              <X size={15} className="text-muted-foreground/40 flex-shrink-0 mt-0.5" />
                            )}
                            <span className={f.included ? "text-foreground" : "text-muted-foreground/50"}>
                              {f.text}
                            </span>
                          </li>
                        ))}
                      </ul>
                      <Link
                        to={Number(plan.price) === 0
                          ? "/login"
                          : `/registro?mode=barber&plan=${encodeURIComponent(plan.name)}&price=${plan.price}`
                        }
                        className={`block text-center px-5 py-3 font-semibold rounded-lg transition-opacity text-sm sm:text-base ${
                          plan.recommended
                            ? "bg-primary text-primary-foreground hover:opacity-90"
                            : "border border-border text-foreground hover:bg-secondary"
                        }`}
                      >
                        {Number(plan.price) === 0 ? "Começar grátis" : (freeTrialEnabled && plan.has_trial) ? "Testar grátis" : ctaText}
                      </Link>
                    </CardContent>
                  </Card>
                </motion.div>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
};

export default PlansSection;
