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
    <section id="planos" className="py-24 md:py-40 px-6 relative overflow-hidden bg-background">
      {/* Dynamic Background Elements */}
      <div className="absolute inset-0 z-0 pointer-events-none">
        <div className="absolute top-1/4 left-0 w-96 h-96 bg-primary/5 blur-[120px]" />
        <div className="absolute bottom-1/4 right-0 w-[500px] h-[500px] bg-primary/10 blur-[150px]" />
      </div>

      <div className="max-w-7xl mx-auto relative z-10">
        <div className="text-center max-w-3xl mx-auto mb-24">
          <motion.div
            initial={{ opacity: 0, scale: 0.9 }}
            whileInView={{ opacity: 1, scale: 1 }}
            viewport={{ once: true }}
            className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full glass-card text-primary mb-10 border border-primary/20"
          >
            <span className="text-[10px] font-bold tracking-[0.2em] uppercase">Scale with Confidence</span>
          </motion.div>
          <motion.h2
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            className="text-5xl md:text-6xl lg:text-7xl font-black mb-8 tracking-tighter"
          >
            Pricing built for <span className="text-gradient-primary">elite growth</span>
          </motion.h2>
          <motion.p
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ delay: 0.1 }}
            className="text-xl md:text-2xl text-muted-foreground leading-relaxed font-medium tracking-tight"
          >
            Transparent plans. No hidden fees. {freeTrialEnabled 
              ? "Start your free trial and experience the next level of management." 
              : "Subscribe now and take absolute control of your operations."}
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
            <div className={`grid gap-10 ${gridClass}`}>
              {visiblePlans.map((plan, i) => {
                const features = buildFeatures(plan.limits || {});
                const isRecommended = plan.recommended;

                return (
                  <motion.div
                    key={i}
                    initial={{ opacity: 0, y: 50 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true }}
                    transition={{ delay: i * 0.1, duration: 0.8, ease: [0.16, 1, 0.3, 1] }}
                    whileHover={{ y: -16, transition: { duration: 0.4 } }}
                    className={`relative flex flex-col p-12 rounded-[3.5rem] transition-all duration-500 overflow-hidden ${
                      isRecommended 
                        ? "bg-primary text-primary-foreground shadow-[0_40px_100px_-25px_hsl(var(--primary)/0.4)] z-20 scale-105" 
                        : "glass-card border-white/10 hover:border-primary/40 z-10"
                    }`}
                  >
                    {isRecommended && (
                      <div className="absolute top-0 left-0 right-0 p-8 opacity-20 bg-gradient-to-b from-white to-transparent pointer-events-none" />
                    )}

                    {isRecommended && (
                      <div className="absolute top-0 right-0 p-8">
                        <div className="px-5 py-2 bg-white/20 backdrop-blur-md rounded-full text-[10px] font-black uppercase tracking-[0.2em]">
                          Highly Recommended
                        </div>
                      </div>
                    )}

                    <div className="mb-12">
                      <h3 className={`text-3xl font-black mb-6 uppercase tracking-tight ${isRecommended ? "text-white" : "text-foreground"}`}>{plan.name}</h3>
                      <div className="flex items-baseline gap-1">
                        <span className={`text-6xl font-black tracking-tighter ${isRecommended ? "text-white" : "text-foreground"}`}>
                          {Number(plan.price) === 0 ? "Free" : `$${Math.floor(Number(plan.price))}`}
                        </span>
                        {Number(plan.price) > 0 && (
                          <span className={`text-2xl font-bold opacity-60 ${isRecommended ? "text-white" : "text-muted-foreground"}`}>,{(Number(plan.price) % 1).toFixed(2).split('.')[1]}</span>
                        )}
                        {Number(plan.price) > 0 && (
                          <span className={`text-lg opacity-60 ml-2 font-bold ${isRecommended ? "text-white" : "text-muted-foreground"}`}>/mo</span>
                        )}
                      </div>
                    </div>

                    <div className="space-y-5 mb-14 flex-1">
                      {features.map((f, j) => (
                        <div key={j} className="flex items-center gap-5">
                          <div className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 ${
                            isRecommended 
                              ? "bg-white/20 text-white" 
                              : f.included ? "bg-primary/10 text-primary" : "bg-white/5 text-white/20"
                          }`}>
                            {f.included ? <Check size={18} strokeWidth={3} /> : <X size={18} strokeWidth={3} />}
                          </div>
                          <span className={`text-lg font-bold tracking-tight ${
                            isRecommended ? "text-white" : f.included ? "text-foreground" : "text-muted-foreground/40"
                          }`}>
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
                      className={`w-full py-6 rounded-3xl font-black text-xl text-center transition-all duration-300 shadow-2xl ${
                        isRecommended
                          ? "bg-white text-primary hover:bg-white/90"
                          : "bg-primary text-white hover:glow-primary"
                      }`}
                    >
                      {Number(plan.price) === 0 ? "Start Free" : (freeTrialEnabled && plan.has_trial) ? "Try for Free" : ctaText}
                    </Link>

                    <p className={`mt-8 text-center text-[10px] font-black uppercase tracking-[0.25em] opacity-40 ${isRecommended ? "text-white" : "text-muted-foreground"}`}>
                      Cancel anytime • No commitment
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
