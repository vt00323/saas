import { motion } from "framer-motion";
import { Link } from "react-router-dom";
import { ArrowRight, Shield, Zap, HeartHandshake } from "lucide-react";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";

const benefits = [
  { icon: Zap, text: "Ativação imediata" },
  { icon: Shield, text: "Sem fidelidade" },
  { icon: HeartHandshake, text: "Suporte humanizado" },
];

const CTASection = () => {
  const registerUrl = "/registro?mode=barber";
  const [trialEnabled, setTrialEnabled] = useState(false);

  useEffect(() => {
    const fetchConfig = async () => {
      try {
        const { data } = await supabase.rpc("get_public_billing_config" as any);
        if (data && typeof data === "object") {
          const config = data as Record<string, any>;
          setTrialEnabled(
            config.free_trial_enabled === true ||
            config.free_trial_enabled === "true"
          );
        }
      } catch {
        // keep default off
      }
    };
    fetchConfig();
  }, []);

  return (
    <section className="py-20 sm:py-28 px-4 sm:px-6 border-t border-border/60">
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, margin: "-60px" }}
        transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
        className="max-w-4xl mx-auto bg-card border border-border/70 rounded-2xl p-8 sm:p-12 md:p-16 text-center"
      >
        <h2 className="font-display text-3xl sm:text-4xl md:text-5xl font-semibold leading-tight mb-4">
          Pronto para profissionalizar sua barbearia?
        </h2>
        <p className="text-base text-muted-foreground mb-8 max-w-lg mx-auto leading-relaxed">
          Junte-se às barbearias que já organizam agendamentos, finanças e equipe em um só lugar.
        </p>

        <div className="flex flex-wrap justify-center gap-4 sm:gap-6 mb-8">
          {benefits.map((b) => (
            <span key={b.text} className="flex items-center gap-1.5 text-xs sm:text-sm text-muted-foreground">
              <b.icon size={14} className="text-primary" /> {b.text}
            </span>
          ))}
        </div>

        <div className="flex flex-col sm:flex-row gap-3 justify-center items-center">
          <Link
            to={registerUrl}
            className="inline-flex items-center gap-2 px-8 py-3.5 font-semibold rounded-lg bg-primary text-primary-foreground hover:opacity-90 transition-opacity text-sm sm:text-base"
          >
            Criar conta agora <ArrowRight size={16} />
          </Link>
          {trialEnabled && (
            <Link
              to="/registro?mode=barber&trial=true"
              className="text-sm font-semibold text-primary hover:underline underline-offset-4"
            >
              ou testar grátis primeiro
            </Link>
          )}
        </div>
      </motion.div>
    </section>
  );
};

export default CTASection;
