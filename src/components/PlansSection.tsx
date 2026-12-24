import { motion } from "framer-motion";
import { Check, X, HelpCircle } from "lucide-react";
import { Link } from "react-router-dom";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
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
  const ctaText = settings.homepage_cta_text || "Começar agora";
  const visiblePlans = plans.filter((plan) => freeTrialEnabled || Number(plan.price) > 0);

  return (
    <section id="planos" className="py-20 sm:py-28 px-5 sm:px-8 border-t border-border">
      <div className="max-w-7xl mx-auto">
        <div className="grid lg:grid-cols-12 gap-8 mb-12 sm:mb-16 items-end">
          <div className="lg:col-span-7">
            <p className="font-mono text-xs tracking-[0.2em] uppercase text-primary mb-4">05 · Planos</p>
            <h2 className="font-display text-3xl sm:text-4xl md:text-5xl leading-[1.05] tracking-tight">
              Um plano para cada estágio da barbearia.
            </h2>
          </div>
          <div className="lg:col-span-5">
            <p className="text-base text-muted-foreground leading-relaxed mb-3">
              {freeTrialEnabled
                ? "Teste grátis por tempo limitado. Cancele quando quiser, sem multas."
                : "Comece hoje mesmo. Cancele quando quiser, sem multas."}
            </p>
            <p className="text-xs text-muted-foreground/70 flex items-center gap-1.5 font-mono">
              <HelpCircle size={13} /> Dúvida sobre qual plano? Fale com a gente.
            </p>
          </div>
        </div>

        {loading && (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-px bg-border border border-border">
            {[0, 1, 2].map((i) => (
              <div key={i} className="bg-background p-6 sm:p-8">
                <Skeleton className="h-5 w-1/3 mb-4 bg-muted" />
                <Skeleton className="h-8 w-1/2 mb-6 bg-muted" />
                <div className="space-y-2 mb-6">
                  {[0, 1, 2, 3, 4].map((j) => (
                    <Skeleton key={j} className="h-4 w-full bg-muted" />
                  ))}
                </div>
                <Skeleton className="h-10 w-full bg-muted" />
              </div>
            ))}
          </div>
        )}

        {!loading && error && (
          <div className="border border-border bg-card/40 rounded-sm p-10 text-center">
            <p className="text-sm text-muted-foreground mb-4 font-mono">{error}</p>
            <Button variant="outline" onClick={fetchData} className="rounded-sm">Tentar novamente</Button>
          </div>
        )}

        {!loading && !error && visiblePlans.length === 0 && (
          <div className="border border-border bg-card/40 rounded-sm p-10 text-center">
            <p className="text-sm text-muted-foreground font-mono">Nenhum plano disponível no momento.</p>
          </div>
        )}

        {!loading && !error && visiblePlans.length > 0 && (
          <div className={`grid grid-cols-1 gap-px bg-border border border-border ${
            visiblePlans.length === 1 ? "max-w-md mx-auto" :
            visiblePlans.length === 2 ? "sm:grid-cols-2 max-w-3xl mx-auto" :
            visiblePlans.length === 3 ? "sm:grid-cols-3" : "sm:grid-cols-2 lg:grid-cols-4"
          }`}>
            {visiblePlans.map((plan, i) => {
              const features = buildFeatures(plan.limits || {});
              return (
                <motion.div
                  key={i}
                  initial={{ opacity: 0, y: 16 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, margin: "-40px" }}
                  transition={{ delay: i * 0.06, duration: 0.4 }}
                  className={`p-6 sm:p-8 flex flex-col ${
                    plan.recommended ? "bg-card" : "bg-background"
                  }`}
                >
                  {plan.recommended && (
                    <span className="self-start mb-4 px-2 py-1 text-[10px] font-mono font-semibold rounded-sm bg-primary text-primary-foreground uppercase tracking-widest">
                      Recomendado
                    </span>
                  )}
                  <h3 className="font-mono text-sm uppercase tracking-widest text-muted-foreground mb-2">{plan.name}</h3>
                  <div className="mb-5">
                    <span className="font-display text-3xl sm:text-4xl font-bold tracking-tight">
                      {Number(plan.price) === 0 ? "Grátis" : `R$ ${Number(plan.price).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`}
                    </span>
                    {Number(plan.price) > 0 && <span className="text-xs text-muted-foreground font-mono ml-1">/mês</span>}
                  </div>
                  {freeTrialEnabled && plan.has_trial && (
                    <span className="inline-block px-2 py-0.5 text-[10px] font-mono font-semibold rounded-sm bg-green-500/10 text-green-500 border border-green-500/20 mb-4 w-fit">
                      Teste grátis disponível
                    </span>
                  )}
                  <ul className="space-y-2 mb-6 flex-1">
                    {features.map((f, j) => (
                      <li key={j} className="flex items-start gap-2 text-sm">
                        {f.included ? (
                          <Check size={14} className="text-primary flex-shrink-0 mt-0.5" />
                        ) : (
                          <X size={14} className="text-muted-foreground/30 flex-shrink-0 mt-0.5" />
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
                    className={`block text-center px-5 py-3 font-semibold rounded-sm transition-opacity text-sm ${
                      plan.recommended
                        ? "bg-primary text-primary-foreground hover:opacity-90"
                        : "border border-border text-foreground hover:bg-secondary"
                    }`}
                  >
                    {Number(plan.price) === 0 ? "Começar grátis" : (freeTrialEnabled && plan.has_trial) ? "Testar grátis" : ctaText}
                  </Link>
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
