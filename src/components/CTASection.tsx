import { motion } from "framer-motion";
import { Link } from "react-router-dom";
import { ArrowRight, Shield, Zap, HeartHandshake, Gift } from "lucide-react";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";

const benefits = [
  { icon: Zap, text: "Ativação imediata" },
  { icon: Shield, text: "Sem fidelidade" },
  { icon: HeartHandshake, text: "Suporte humanizado" },
];

const CTASection = () => {
  const { user, isAdmin } = useAuth();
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
      } catch { /* silent */ }
    };
    fetchConfig();
  }, []);

  return (
    <section className="py-16 sm:py-20 px-4 sm:px-6">
      <motion.div
        initial={{ opacity: 0, y: 30, scale: 0.95 }}
        whileInView={{ opacity: 1, y: 0, scale: 1 }}
        viewport={{ once: true }}
        transition={{ type: "spring", stiffness: 100, damping: 20 }}
        whileHover={{ scale: 1.01, transition: { type: "spring", stiffness: 200 } }}
        className="max-w-4xl mx-auto relative rounded-3xl overflow-hidden group"
      >
        <div className="absolute inset-0 bg-gradient-gold opacity-10 group-hover:opacity-15 transition-opacity duration-500" />
        <div className="absolute inset-0 bg-card" />
        <div className="relative border border-primary/20 group-hover:border-primary/40 rounded-3xl p-8 sm:p-12 md:p-16 text-center transition-colors duration-300">
          <motion.h2
            initial={{ opacity: 0, y: 15 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ delay: 0.1, type: "spring", stiffness: 120 }}
            className="text-2xl sm:text-3xl md:text-4xl font-extrabold mb-4"
          >
            Profissionalize sua barbearia{" "}
            <span className="text-gradient-gold">agora mesmo</span>
          </motion.h2>
          <motion.p
            initial={{ opacity: 0 }}
            whileInView={{ opacity: 1 }}
            viewport={{ once: true }}
            transition={{ delay: 0.2 }}
            className="text-sm sm:text-base text-muted-foreground mb-8 max-w-lg mx-auto"
          >
            Junte-se às barbearias que já estão usando o OppsEvo para organizar agendamentos, finanças e equipe em um só lugar.
          </motion.p>

          <div className="flex flex-wrap justify-center gap-4 sm:gap-6 mb-8">
            {benefits.map((b, i) => (
              <motion.span
                key={i}
                initial={{ opacity: 0, y: 10 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: 0.3 + i * 0.1, type: "spring", stiffness: 200 }}
                whileHover={{ scale: 1.1, transition: { type: "spring", stiffness: 400 } }}
                className="flex items-center gap-1.5 text-xs sm:text-sm text-muted-foreground cursor-default"
              >
                <b.icon size={14} className="text-primary" /> {b.text}
              </motion.span>
            ))}
          </div>

          <motion.div
            initial={{ opacity: 0, y: 15 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ delay: 0.5, type: "spring", stiffness: 150 }}
            className="flex flex-col sm:flex-row gap-3 justify-center items-center"
          >
            <motion.div whileHover={{ scale: 1.06 }} whileTap={{ scale: 0.96 }}>
              <Link
                to={user && isAdmin ? "/admin" : registerUrl}
                className="inline-flex items-center gap-2 px-10 py-4 font-bold rounded-xl bg-gradient-gold text-primary-foreground hover:shadow-[0_12px_40px_-8px_hsl(var(--primary)/0.5)] transition-all duration-300 shadow-gold text-base sm:text-lg cursor-pointer"
              >
                {user && isAdmin ? "Ir para o Painel" : "Começar Agora"} <ArrowRight size={18} />
              </Link>
            </motion.div>

            {trialEnabled && (
              <motion.div
                whileHover={{ scale: 1.06 }}
                whileTap={{ scale: 0.96 }}
                initial={{ opacity: 0, scale: 0.9 }}
                whileInView={{ opacity: 1, scale: 1 }}
                viewport={{ once: true }}
                transition={{ delay: 0.6, type: "spring", stiffness: 200 }}
              >
                <Link
                  to={user && isAdmin ? "/admin" : "/registro?mode=barber&trial=true"}
                  className="inline-flex items-center gap-2 px-8 py-4 font-bold rounded-xl border border-green-500/40 text-green-600 dark:text-green-400 bg-green-500/5 hover:bg-green-500/10 hover:border-green-500/60 transition-all duration-300 text-base sm:text-lg cursor-pointer"
                >
                  <Gift size={18} /> {user && isAdmin ? "Painel de Controle" : "Testar Grátis"}
                </Link>
              </motion.div>
            )}
          </motion.div>
        </div>
      </motion.div>
    </section>
  );
};

export default CTASection;
