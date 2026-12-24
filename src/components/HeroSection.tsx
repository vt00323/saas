import { motion } from "framer-motion";
import { Link } from "react-router-dom";
import { ArrowUpRight, Check } from "lucide-react";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import HeroMockups from "@/components/HeroMockups";

const highlights = [
  "Agendamento online 24h",
  "Comandas e produtos",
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
    <section className="relative pt-28 sm:pt-36 md:pt-44 pb-16 sm:pb-24 px-5 sm:px-8 overflow-hidden">
      <div className="max-w-7xl mx-auto">
        <div className="grid lg:grid-cols-12 gap-10 lg:gap-12 items-start">
          {/* Left column — editorial headline */}
          <div className="lg:col-span-7">
            <motion.p
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
              className="font-mono text-xs tracking-[0.2em] uppercase text-primary mb-6"
            >
              Foundry · SaaS de gestão para barbearias
            </motion.p>

            <motion.h1
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.05, ease: [0.22, 1, 0.36, 1] }}
              className="font-display text-[2.75rem] sm:text-6xl md:text-7xl lg:text-[5.5rem] leading-[0.95] tracking-tight mb-6"
            >
              Forje a operação da sua barbearia.
            </motion.h1>

            <motion.p
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 0.12, ease: [0.22, 1, 0.36, 1] }}
              className="text-base sm:text-lg text-muted-foreground max-w-xl leading-relaxed mb-8"
            >
              Agendamento online, comandas, financeiro, WhatsApp e relatórios em um
              painel único. Sem instalação, funciona no celular e no computador.
              Feito para barbearias brasileiras.
            </motion.p>

            <motion.div
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 0.18, ease: [0.22, 1, 0.36, 1] }}
              className="flex flex-col sm:flex-row gap-3 sm:gap-4 items-start sm:items-center mb-8"
            >
              <Link
                to={registerUrl}
                className="inline-flex items-center gap-2 px-6 py-3.5 font-semibold rounded-sm bg-primary text-primary-foreground hover:opacity-90 transition-opacity text-sm sm:text-base"
              >
                Criar conta grátis <ArrowUpRight size={16} />
              </Link>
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
                Ver como funciona →
              </a>
            </motion.div>

            <motion.ul
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.5, delay: 0.25 }}
              className="grid grid-cols-2 gap-x-6 gap-y-2 max-w-md"
            >
              {highlights.map((h) => (
                <li key={h} className="flex items-center gap-2 text-sm text-muted-foreground">
                  <Check size={14} className="text-primary flex-shrink-0" /> {h}
                </li>
              ))}
            </motion.ul>

            <motion.p
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.5, delay: 0.3 }}
              className="text-xs text-muted-foreground/70 mt-6 font-mono"
            >
              Sem fidelidade · Cancele quando quiser · Ativação imediata
            </motion.p>
          </div>

          {/* Right column — product evidence */}
          <motion.div
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, delay: 0.15, ease: [0.22, 1, 0.36, 1] }}
            className="lg:col-span-5 relative w-full min-w-0"
          >
            <div className="border border-border bg-card/40 rounded-xl p-1 w-full min-w-0 overflow-hidden">
              <div className="flex items-center gap-2 px-3 py-2 border-b border-border/60">
                <span className="w-2.5 h-2.5 rounded-full bg-destructive/70" />
                <span className="w-2.5 h-2.5 rounded-full bg-amber-500/70" />
                <span className="w-2.5 h-2.5 rounded-full bg-green-500/70" />
                <span className="ml-3 font-mono text-[10px] text-muted-foreground truncate min-w-0">oppsevo.lovable.app/admin</span>
              </div>
              <HeroMockups />
            </div>
            <div className="mt-3 flex items-center justify-between text-[10px] font-mono text-muted-foreground/60">
              <span>FIG.01 — PAINEL ADMINISTRATIVO</span>
              <span>PRÉVIA INTERATIVA</span>
            </div>
          </motion.div>
        </div>
      </div>
    </section>
  );
};

export default HeroSection;
