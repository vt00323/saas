import { motion } from "framer-motion";
import { Link } from "react-router-dom";
import { ArrowRight, Check } from "lucide-react";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import HeroMockups from "@/components/HeroMockups";

const highlights = [
  "Agendamento online 24h",
  "Financeiro e comandas",
  "Lembretes via WhatsApp",
  "Relatórios em tempo real",
];

const HeroSection = () => {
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
    <section className="relative pt-28 sm:pt-32 md:pt-40 pb-16 sm:pb-20 px-4 sm:px-6 overflow-hidden">
      <div className="max-w-7xl mx-auto grid lg:grid-cols-12 gap-10 lg:gap-12 items-center">
        <motion.div
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
          className="lg:col-span-6 text-center lg:text-left"
        >
          <p className="text-xs sm:text-sm font-semibold tracking-[0.18em] uppercase text-primary mb-5">
            Sistema de gestão para barbearias
          </p>
          <h1 className="font-display text-4xl sm:text-5xl md:text-6xl lg:text-7xl font-semibold leading-[1.02] tracking-tight mb-6 text-foreground">
            Sua barbearia organizada,{" "}
            <span className="text-primary">do agendamento ao caixa.</span>
          </h1>
          <p className="text-base sm:text-lg text-muted-foreground mb-8 max-w-xl mx-auto lg:mx-0 leading-relaxed">
            Agendamento online 24h, comandas, financeiro, WhatsApp e relatórios
            em uma plataforma feita para barbearias brasileiras. Sem instalação,
            funciona no celular e no computador.
          </p>

          <ul className="grid grid-cols-2 gap-x-4 gap-y-2 mb-9 max-w-md mx-auto lg:mx-0">
            {highlights.map((h) => (
              <li key={h} className="flex items-center gap-2 text-sm text-muted-foreground">
                <Check size={16} className="text-primary flex-shrink-0" /> {h}
              </li>
            ))}
          </ul>

          <div className="flex flex-col sm:flex-row gap-3 sm:gap-4 justify-center lg:justify-start items-center">
            <motion.div whileHover={{ y: -2 }} whileTap={{ scale: 0.98 }}>
              <Link
                to={registerUrl}
                className="inline-flex items-center gap-2 px-7 py-3.5 font-semibold rounded-lg bg-primary text-primary-foreground hover:opacity-90 transition-opacity text-sm sm:text-base"
              >
                Criar conta grátis <ArrowRight size={16} />
              </Link>
            </motion.div>
            {trialEnabled && (
              <Link
                to="/registro?mode=barber&trial=true"
                className="text-sm font-semibold text-primary hover:underline underline-offset-4"
              >
                Testar grátis primeiro
              </Link>
            )}
            <a
              href="#como-funciona"
              onClick={(e) => {
                e.preventDefault();
                document.getElementById("como-funciona")?.scrollIntoView({ behavior: "smooth" });
              }}
              className="text-sm font-medium text-muted-foreground hover:text-foreground transition-colors"
            >
              Ver como funciona
            </a>
          </div>

          <p className="text-xs text-muted-foreground/70 mt-6">
            Sem fidelidade. Cancele quando quiser.
          </p>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.7, delay: 0.15, ease: [0.22, 1, 0.36, 1] }}
          className="lg:col-span-6"
        >
          <HeroMockups />
        </motion.div>
      </div>
    </section>
  );
};

export default HeroSection;
