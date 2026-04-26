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
    <section id="planos" className="py-24 sm:py-32 px-4 sm:px-6 relative overflow-hidden">
      <div className="absolute top-0 inset-x-0 h-px bg-gradient-to-r from-transparent via-border to-transparent" />
      <div className="max-w-6xl mx-auto">
        <div className="text-center mb-10 sm:mb-12 md:mb-16">
          <motion.span
            initial={{ opacity: 0 }}
            whileInView={{ opacity: 1 }}
            viewport={{ once: true }}
            className="inline-block px-4 py-1.5 text-[10px] sm:text-xs font-semibold rounded-full bg-primary/10 text-primary border border-primary/20 mb-4 tracking-wide"
          >
            Planos Acessíveis
          </motion.span>
          <motion.h2
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            className="text-2xl sm:text-3xl md:text-4xl font-extrabold mb-3"
          >
            Escolha o Plano <span className="text-gradient-gold">Ideal</span>
          </motion.h2>
          <motion.p
            initial={{ opacity: 0, y: 10 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            className="text-sm text-muted-foreground max-w-lg mx-auto"
          >
            {freeTrialEnabled
              ? "Teste grátis por tempo limitado. Cancele quando quiser, sem multas."
              : "Comece hoje mesmo. Cancele quando quiser, sem multas."}
          </motion.p>
        </div>

        {(() => {
          const visiblePlans = plans.filter((plan) => freeTrialEnabled || Number(plan.price) > 0);
          const count = visiblePlans.length;
          const gridClass = count === 1
            ? "sm:grid-cols-1 max-w-md"
            : count === 2
              ? "sm:grid-cols-2 max-w-3xl"
              : count === 3
                ? "sm:grid-cols-3"
                : "sm:grid-cols-2 lg:grid-cols-4";

          return (
            <div className={`grid grid-cols-1 gap-5 sm:gap-6 md:gap-8 max-w-5xl mx-auto ${gridClass}`}>
              {visiblePlans.map((plan, i) => {
            const features = buildFeatures(plan.limits || {});

            return (
              <motion.div
                key={i}
                initial={{ opacity: 0, y: 30 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: i * 0.12, type: "spring", stiffness: 260, damping: 20 }}
                whileHover={{ 
                  y: -8, 
                  scale: 1.03,
                  transition: { type: "spring", stiffness: 400, damping: 15 }
                }}
                whileTap={{ scale: 0.98 }}
                className={`relative bg-card border rounded-2xl p-6 sm:p-8 md:p-10 flex flex-col cursor-pointer transition-all duration-300 group ${
                  plan.recommended 
                    ? "border-primary/50 shadow-gold scale-105 z-10 bg-gradient-to-b from-card to-primary/[0.02]" 
                    : "border-border/50 hover:border-primary/30 hover:-translate-y-1"
                }`}
              >
                {plan.recommended && (
                  <div className="absolute inset-x-0 -top-px h-1 bg-gradient-to-r from-transparent via-primary to-transparent" />
                )}
                {plan.recommended && (
                  <motion.span 
                    initial={{ scale: 0, opacity: 0 }}
                    whileInView={{ scale: 1, opacity: 1 }}
                    viewport={{ once: true }}
                    transition={{ delay: i * 0.12 + 0.3, type: "spring", stiffness: 500 }}
                    className="absolute -top-4 inset-x-0 mx-auto w-fit px-4 py-1 text-[10px] sm:text-xs font-black rounded-full bg-primary text-primary-foreground shadow-lg shadow-primary/20 uppercase tracking-widest z-10"
                  >
                    Recomendado
                  </motion.span>
                )}

                <h3 className="text-base sm:text-lg md:text-xl font-extrabold mb-1 group-hover:text-primary transition-colors duration-300">{plan.name}</h3>

                <div className="mb-4">
                  <span className="text-2xl sm:text-3xl font-extrabold text-foreground group-hover:text-primary transition-colors duration-300">
                    {Number(plan.price) === 0 ? "Grátis" : `R$ ${Number(plan.price).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`}
                  </span>
                  {Number(plan.price) > 0 && <span className="text-xs text-muted-foreground">/mês</span>}
                </div>

                {freeTrialEnabled && plan.has_trial && (
                  <span className="inline-block px-2 py-0.5 text-[10px] font-semibold rounded-full bg-green-500/10 text-green-600 dark:text-green-400 border border-green-500/20 mb-4 w-fit">
                    Teste grátis disponível
                  </span>
                )}

                <ul className="space-y-2 sm:space-y-2.5 mb-6 sm:mb-8 flex-1">
                  {features.map((f, j) => (
                    <motion.li 
                      key={j} 
                      className="flex items-start gap-2 text-xs sm:text-sm"
                      initial={{ opacity: 0, x: -10 }}
                      whileInView={{ opacity: 1, x: 0 }}
                      viewport={{ once: true }}
                      transition={{ delay: i * 0.1 + j * 0.04 }}
                    >
                      {f.included ? (
                        <Check size={14} className="text-primary flex-shrink-0 mt-0.5 group-hover:scale-110 transition-transform duration-200" />
                      ) : (
                        <X size={14} className="text-muted-foreground/40 flex-shrink-0 mt-0.5" />
                      )}
                      <span className={f.included ? "text-foreground" : "text-muted-foreground/50"}>
                        {f.text}
                      </span>
                    </motion.li>
                  ))}
                </ul>

                <Link
                  to={Number(plan.price) === 0
                    ? "/login"
                    : `/registro?mode=barber&plan=${encodeURIComponent(plan.name)}&price=${plan.price}`
                  }
                  className={`relative block text-center px-5 sm:px-6 py-2.5 sm:py-3 font-semibold rounded-xl transition-all duration-300 text-sm sm:text-base overflow-hidden ${
                    plan.recommended
                      ? "bg-gradient-gold text-primary-foreground shadow-gold hover:shadow-[0_8px_30px_-4px_hsl(var(--primary)/0.5)] hover:scale-[1.02] active:scale-[0.98]"
                      : "border border-border text-foreground hover:bg-primary hover:text-primary-foreground hover:border-primary hover:scale-[1.02] active:scale-[0.98]"
                  }`}
                >
                  {Number(plan.price) === 0 ? "Começar Grátis" : (freeTrialEnabled && plan.has_trial) ? "Testar Grátis" : ctaText}
                </Link>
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
