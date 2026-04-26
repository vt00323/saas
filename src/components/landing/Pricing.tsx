import { motion } from "framer-motion";
import { Check, X } from "lucide-react";
import { Link } from "react-router-dom";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";

const Pricing = () => {
  const [plans, setPlans] = useState<any[]>([]);
  const [trialEnabled, setTrialEnabled] = useState(false);

  useEffect(() => {
    const fetchData = async () => {
      const [plansRes, settingsRes] = await Promise.all([
        supabase.rpc("get_public_plans" as any),
        supabase.rpc("get_public_billing_config" as any),
      ]);
      if (plansRes.data) setPlans(plansRes.data as any[]);
      if (settingsRes.data) setTrialEnabled((settingsRes.data as any).free_trial_enabled === true);
    };
    fetchData();
  }, []);

  if (!plans.length) return null;

  return (
    <section id="pricing" className="py-24 bg-background relative overflow-hidden">
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[800px] h-[800px] bg-primary/5 blur-[150px] rounded-full pointer-events-none" />
      
      <div className="container mx-auto px-6 relative z-10">
        <div className="text-center max-w-3xl mx-auto mb-20">
          <motion.h2
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            className="text-4xl md:text-5xl font-black tracking-tight mb-6"
          >
            Preços transparentes, <br />
            <span className="text-primary">sem surpresas.</span>
          </motion.h2>
          <p className="text-lg text-muted-foreground">
            Escolha o plano que melhor se adapta ao tamanho da sua ambição. Todos os planos incluem nossa tecnologia de ponta.
          </p>
        </div>

        <div className="grid md:grid-cols-3 gap-8 max-w-6xl mx-auto">
          {plans.map((plan, index) => (
            <motion.div
              key={plan.name}
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: index * 0.1 }}
              className={`p-8 rounded-[2.5rem] border ${
                plan.recommended 
                ? "border-primary bg-primary/[0.02] shadow-2xl shadow-primary/10" 
                : "border-white/10 bg-white/[0.02]"
              } relative flex flex-col`}
            >
              {plan.recommended && (
                <span className="absolute -top-4 left-1/2 -translate-x-1/2 px-4 py-1 bg-primary text-primary-foreground text-[10px] font-black uppercase tracking-widest rounded-full">
                  Mais Popular
                </span>
              )}

              <div className="mb-8">
                <h3 className="text-xl font-bold mb-2">{plan.name}</h3>
                <div className="flex items-baseline gap-1">
                  <span className="text-4xl font-black">
                    {Number(plan.price) === 0 ? "Grátis" : `R$ ${plan.price}`}
                  </span>
                  {Number(plan.price) > 0 && <span className="text-muted-foreground">/mês</span>}
                </div>
              </div>

              <ul className="space-y-4 mb-10 flex-1">
                {[
                  "Agenda Online 24h",
                  `${plan.limits.barbers || 'Profissionais'} Ilimitados`,
                  "Financeiro Completo",
                  "Notificações WhatsApp",
                  "Suporte prioritário"
                ].map((item, i) => (
                  <li key={i} className="flex items-center gap-3 text-sm">
                    <Check size={18} className="text-primary flex-shrink-0" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>

              <Link
                to={Number(plan.price) === 0 ? "/registro" : `/registro?plan=${plan.name}`}
                className={`w-full py-4 rounded-2xl font-bold text-center transition-all ${
                  plan.recommended
                  ? "bg-primary text-primary-foreground hover:scale-[1.02]"
                  : "bg-white/10 text-foreground hover:bg-white/20"
                }`}
              >
                {Number(plan.price) === 0 ? "Começar Agora" : "Assinar Agora"}
              </Link>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
};

export default Pricing;