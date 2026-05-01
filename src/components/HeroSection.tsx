import { motion } from "framer-motion";
import { Link } from "react-router-dom";
import { Check, ArrowRight, Gift } from "lucide-react";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import HeroMockups from "@/components/HeroMockups";

const highlights = [
  "Agendamento online 24h",
  "Financeiro completo",
  "Notificações WhatsApp",
  "Comandas e produtos",
];

const HeroSection = () => {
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
    <section className="relative pt-24 sm:pt-28 md:pt-32 pb-12 sm:pb-16 md:pb-20 px-4 sm:px-6 overflow-hidden">
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[500px] sm:w-[800px] h-[400px] sm:h-[600px] rounded-full bg-primary/5 blur-[120px] pointer-events-none" />

      <div className="max-w-7xl mx-auto grid lg:grid-cols-2 gap-8 lg:gap-12 items-center">
        <motion.div
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.7, type: "spring", stiffness: 100 }}
          className="text-center lg:text-left"
        >
          <motion.span
            initial={{ opacity: 0, scale: 0.8 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: 0.2, type: "spring", stiffness: 300 }}
            className="inline-block px-3 sm:px-4 py-1 sm:py-1.5 text-[10px] sm:text-xs font-semibold rounded-full bg-primary/10 text-primary border border-primary/20 mb-4 sm:mb-5 tracking-wide"
          >
            Sistema Completo Para Barbearias • 100% Online
          </motion.span>
          <motion.h1
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.3, type: "spring", stiffness: 120 }}
            className="text-3xl sm:text-4xl md:text-5xl lg:text-6xl font-extrabold leading-tight mb-2"
          >
            <span className="text-gradient-gold">OppsEvo</span>
          </motion.h1>
          <motion.h2
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.4, type: "spring", stiffness: 120 }}
            className="text-lg sm:text-xl md:text-2xl lg:text-3xl font-bold leading-snug mb-4 sm:mb-5 text-foreground"
          >
            Gestão Profissional Para Sua Barbearia Crescer
          </motion.h2>
          <motion.p
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.5 }}
            className="text-sm sm:text-base text-muted-foreground mb-6 sm:mb-7 max-w-lg mx-auto lg:mx-0 leading-relaxed"
          >
            Agendamento online, controle financeiro, comandas, notificações por WhatsApp, galeria de cortes e muito mais — tudo em uma plataforma feita para barbearias brasileiras.
          </motion.p>

          <div className="grid grid-cols-2 gap-2 mb-6 sm:mb-7 max-w-md mx-auto lg:mx-0">
            {highlights.map((h, i) => (
              <motion.span
                key={h}
                initial={{ opacity: 0, x: -15 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: 0.5 + i * 0.08, type: "spring", stiffness: 200 }}
                className="flex items-center gap-1.5 text-xs sm:text-sm text-muted-foreground"
              >
                <Check size={14} className="text-primary flex-shrink-0" /> {h}
              </motion.span>
            ))}
          </div>

          <motion.div
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.7, type: "spring", stiffness: 150 }}
            className="flex flex-col sm:flex-row gap-3 sm:gap-4 mb-4 sm:mb-5 justify-center lg:justify-start"
          >
            <motion.div whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.97 }}>
              <Link
                to={user && isAdmin ? "/admin" : registerUrl}
                className="px-6 sm:px-8 py-3 sm:py-3.5 font-semibold rounded-xl bg-gradient-gold text-primary-foreground hover:shadow-[0_8px_30px_-4px_hsl(var(--primary)/0.5)] transition-all duration-300 shadow-gold text-center flex items-center justify-center gap-2 text-sm sm:text-base cursor-pointer"
              >
                {user && isAdmin ? "Acessar Meu Painel" : "Começar Agora"} <ArrowRight size={16} />
              </Link>
            </motion.div>

            {trialEnabled && (
              <motion.div
                whileHover={{ scale: 1.05 }}
                whileTap={{ scale: 0.97 }}
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ delay: 0.8, type: "spring", stiffness: 200 }}
              >
                <Link
                  to={user && isAdmin ? "/admin" : "/registro?mode=barber&trial=true"}
                  className="px-6 sm:px-8 py-3 sm:py-3.5 font-semibold rounded-xl border border-green-500/40 text-green-600 dark:text-green-400 bg-green-500/5 hover:bg-green-500/10 hover:border-green-500/60 transition-all duration-300 text-center flex items-center justify-center gap-2 text-sm sm:text-base cursor-pointer"
                >
                  <Gift size={16} /> {user && isAdmin ? "Gestão Ativa" : "Testar Grátis"}
                </Link>
              </motion.div>
            )}

            <motion.div whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.97 }}>
              <a
                href="#como-funciona"
                onClick={(e) => {
                  e.preventDefault();
                  document.getElementById("como-funciona")?.scrollIntoView({ behavior: "smooth" });
                }}
                className="px-6 sm:px-8 py-3 sm:py-3.5 font-semibold rounded-xl border border-border text-foreground hover:bg-primary hover:text-primary-foreground hover:border-primary transition-all duration-300 text-center text-sm sm:text-base block"
              >
                Ver Como Funciona
              </a>
            </motion.div>
          </motion.div>

          <motion.p
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.9 }}
            className="text-xs text-muted-foreground/70"
          >
            ✦ Sem instalação • Funciona no celular e computador
          </motion.p>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, scale: 0.9, rotateY: 10 }}
          animate={{ opacity: 1, scale: 1, rotateY: 0 }}
          transition={{ duration: 1, delay: 0.3, type: "spring", stiffness: 80 }}
          className="relative mt-4 lg:mt-0"
        >
          <HeroMockups />
        </motion.div>
      </div>
    </section>
  );
};

export default HeroSection;
