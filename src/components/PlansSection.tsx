import { motion } from "framer-motion";
import { Check, X } from "lucide-react";
import { Link } from "react-router-dom";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";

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

  useEffect(() => {
    const fetchData = async () => {
      const [plansRes, settingsRes] = await Promise.all([
        supabase.rpc("get_public_plans" as any),
        supabase.rpc("get_public_billing_config" as any),
      ]);
      if (plansRes.data && Array.isArray(plansRes.data)) {
        setPlans(plansRes.data as PublicPlan[]);
      }
      if (settingsRes.data && typeof settingsRes.data === "object") {
        setSettings(settingsRes.data as Record<string, any>);
      }
    };
    fetchData();
  }, []);

  const freeTrialEnabled = settings.free_trial_enabled === true;
  const ctaText = settings.homepage_cta_text || "Começar Agora";

  if (plans.length === 0) return null;

  return (
    <section id="planos" className="py-24 md:py-32 px-6 bg-secondary/30 relative overflow-hidden">
      <div className="max-w-7xl mx-auto relative z-10">
        <div className="text-center max-w-3xl mx-auto mb-20">
          <motion.div
            initial={{ opacity: 0, scale: 0.8 }}
            whileInView={{ opacity: 1, scale: 1 }}
            viewport={{ once: true }}
            className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-primary/10 text-primary border border-primary/20 mb-6"
          >
            <span className="text-[10px] font-black uppercase tracking-widest">Investimento Transparente</span>
          </motion.div>
          <motion.h2
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            className="text-4xl md:text-5xl lg:text-6xl font-black mb-8 tracking-tight"
          >
            Escolha o plano para <span className="text-gradient-gold">escalar</span> seu lucro
          </motion.h2>
          <motion.p
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ delay: 0.1 }}
            className="text-lg md:text-xl text-muted-foreground leading-relaxed"
          >
            Sem letras miúdas. {freeTrialEnabled 
              ? "Teste grátis agora e sinta a diferença na sua operação." 
              : "Assine agora e tenha controle total do seu negócio."}
          </motion.p>
        </div>

        {(() => {
          const visiblePlans = plans.filter((plan) => freeTrialEnabled || Number(plan.price) > 0);
          const count = visiblePlans.length;
          const gridClass = count === 1
            ? "max-w-md mx-auto"
            : count === 2
              ? "max-w-4xl mx-auto md:grid-cols-2"
              : "md:grid-cols-2 lg:grid-cols-3";

          return (
            <div className={`grid gap-8 ${gridClass}`}>
              {visiblePlans.map((plan, i) => {
                const features = buildFeatures(plan.limits || {});
                const isRecommended = plan.recommended;

                return (
                  <motion.div
                    key={i}
                    initial={{ opacity: 0, y: 40 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true }}
                    transition={{ delay: i * 0.1, duration: 0.7 }}
                    whileHover={{ y: -12 }}
                    className={`relative flex flex-col p-10 rounded-[3rem] transition-all duration-500 bg-background border ${
                      isRecommended 
                        ? "border-primary shadow-[0_40px_100px_-25px_hsl(var(--primary)/0.25)] z-20 scale-105" 
                        : "border-border hover:border-primary/30 z-10"
                    }`}
                  >
                    {isRecommended && (
                      <div className="absolute top-0 left-1/2 -translate-x-1/2 -translate-y-1/2 px-6 py-2 bg-primary text-primary-foreground text-xs font-black uppercase tracking-[0.2em] rounded-full shadow-lg whitespace-nowrap">
                        Mais Popular
                      </div>
                    )}

                    <div className="mb-10">
                      <h3 className="text-2xl font-black mb-4 uppercase tracking-tight">{plan.name}</h3>
                      <div className="flex items-baseline gap-1">
                        <span className="text-5xl font-black text-foreground">
                          {Number(plan.price) === 0 ? "Grátis" : `R$${Math.floor(Number(plan.price))}`}
                        </span>
                        {Number(plan.price) > 0 && (
                          <span className="text-xl font-bold text-muted-foreground">,{(Number(plan.price) % 1).toFixed(2).split('.')[1]}</span>
                        )}
                        {Number(plan.price) > 0 && (
                          <span className="text-muted-foreground ml-2 font-medium">/mês</span>
                        )}
                      </div>
                    </div>

                    <div className="space-y-4 mb-12 flex-1">
                      {features.map((f, j) => (
                        <div key={j} className="flex items-center gap-4">
                          <div className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 ${f.included ? "bg-primary/10 text-primary" : "bg-muted text-muted-foreground/30"}`}>
                            {f.included ? <Check size={14} strokeWidth={3} /> : <X size={14} strokeWidth={3} />}
                          </div>
                          <span className={`text-base font-medium ${f.included ? "text-foreground" : "text-muted-foreground/50"}`}>
                            {f.text}
                          </span>
                        </div>
                      ))}
                    </div>

                    <Link
                      to={Number(plan.price) === 0
                        ? "/login"
                        : `/registro?mode=barber&plan=${encodeURIComponent(plan.name)}&price=${plan.price}`
                      }
                      className={`w-full py-5 rounded-2xl font-black text-lg text-center transition-all duration-300 ${
                        isRecommended
                          ? "bg-primary text-primary-foreground shadow-[0_15px_30px_-10px_hsl(var(--primary)/0.5)] hover:bg-primary/90"
                          : "bg-secondary text-foreground hover:bg-primary hover:text-primary-foreground border border-border/50"
                      }`}
                    >
                      {Number(plan.price) === 0 ? "Começar Grátis" : (freeTrialEnabled && plan.has_trial) ? "Testar Grátis" : ctaText}
                    </Link>

                    <p className="mt-6 text-center text-xs font-bold text-muted-foreground uppercase tracking-widest opacity-60">
                      Cancele quando quiser • Sem fidelidade
                    </p>
                  </motion.div>
                );
              })}
            </div>
          );
        })()}
      </div>
    </section>
  );
};

export default PlansSection;
