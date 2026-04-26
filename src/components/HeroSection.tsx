import { motion } from "framer-motion";
import { Link } from "react-router-dom";
import { ArrowRight, Gift } from "lucide-react";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import HeroMockups from "@/components/HeroMockups";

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
      } catch { /* silent */ }
    };
    fetchConfig();
  }, []);

  return (
    <section className="relative min-h-[95vh] flex items-center pt-28 pb-12 px-4 overflow-hidden bg-[#050505]">
      {/* Background Textures & Elements */}
      <div className="absolute inset-0 opacity-20 pointer-events-none">
        <div className="absolute top-0 left-0 w-full h-full bg-[url('https://www.transparenttextures.com/patterns/carbon-fibre.pattern')] opacity-10"></div>
        <div className="absolute -top-[10%] -left-[10%] w-[40%] h-[40%] bg-primary/20 blur-[150px] rounded-full"></div>
        <div className="absolute -bottom-[10%] -right-[10%] w-[40%] h-[40%] bg-primary/10 blur-[150px] rounded-full"></div>
      </div>

      <div className="max-w-7xl mx-auto w-full relative z-10">
        <div className="grid lg:grid-cols-[1.2fr_0.8fr] gap-12 items-center">
          <motion.div
            initial={{ opacity: 0, x: -50 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.8, ease: "easeOut" }}
            className="text-left"
          >
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.2 }}
              className="flex items-center gap-2 mb-6"
            >
              <div className="h-[1px] w-12 bg-primary"></div>
              <span className="text-primary font-black uppercase tracking-[0.3em] text-[10px] sm:text-xs">
                A evolução da sua barbearia
              </span>
            </motion.div>

            <motion.h1
              initial={{ opacity: 0, y: 30 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.3, duration: 0.6 }}
              className="text-5xl sm:text-6xl md:text-7xl lg:text-8xl font-[900] leading-[0.9] tracking-tighter mb-6 text-white uppercase"
            >
              Pare de perder <br />
              <span className="text-gradient-gold">clientes</span> por <br />
              falta de gestão
            </motion.h1>

            <motion.p
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.5 }}
              className="text-lg sm:text-xl text-zinc-400 mb-8 max-w-xl leading-relaxed font-medium"
            >
              Abandone o papel e as planilhas. Tenha uma agenda lotada, financeiro no controle e clientes fidelizados com a plataforma nº 1 para barbeiros de elite.
            </motion.p>

            <div className="flex flex-col sm:flex-row gap-4 mb-12">
              <motion.div
                whileHover={{ scale: 1.02, x: 5 }}
                whileTap={{ scale: 0.98 }}
                className="relative group"
              >
                <div className="absolute -inset-1 bg-gradient-to-r from-primary to-amber-600 rounded-xl blur opacity-25 group-hover:opacity-100 transition duration-1000 group-hover:duration-200"></div>
                <Link
                  to={registerUrl}
                  className="relative px-8 py-5 bg-primary text-primary-foreground font-black rounded-xl flex items-center justify-center gap-3 transition-all duration-300 text-base sm:text-lg uppercase tracking-wider"
                >
                  Lotar minha agenda hoje <ArrowRight size={20} strokeWidth={3} />
                </Link>
              </motion.div>

              {trialEnabled && (
                <Link
                  to="/registro?mode=barber&trial=true"
                  className="px-8 py-5 border-2 border-zinc-800 text-white font-bold rounded-xl hover:bg-zinc-900 transition-all duration-300 text-center flex items-center justify-center gap-2 text-base sm:text-lg uppercase tracking-wider"
                >
                  <Gift size={20} /> Testar Grátis
                </Link>
              )}
            </div>

            <div className="flex items-center gap-6 opacity-50">
              <div className="flex -space-x-3">
                {[1, 2, 3, 4].map((i) => (
                  <div key={i} className="w-10 h-10 rounded-full border-2 border-[#050505] bg-zinc-800 overflow-hidden">
                    <img src={`https://i.pravatar.cc/100?img=${i + 10}`} alt="User" className="w-full h-full object-cover" />
                  </div>
                ))}
              </div>
              <p className="text-xs sm:text-sm text-zinc-300 font-bold">
                +500 barbeiros <br /> já evoluíram
              </p>
            </div>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, scale: 0.8, x: 50 }}
            animate={{ opacity: 1, scale: 1, x: 0 }}
            transition={{ duration: 1, delay: 0.2, ease: "easeOut" }}
            className="relative hidden lg:block"
          >
            <div className="absolute inset-0 bg-primary/20 blur-[120px] rounded-full -z-10 animate-pulse"></div>
            <div className="scale-110 translate-x-12">
              <HeroMockups />
            </div>
          </motion.div>
        </div>
      </div>

      {/* Scroll Indicator */}
      <motion.div 
        animate={{ y: [0, 10, 0] }}
        transition={{ duration: 2, repeat: Infinity }}
        className="absolute bottom-8 left-1/2 -translate-x-1/2 flex flex-col items-center gap-2 opacity-30"
      >
        <span className="text-[10px] uppercase tracking-[0.2em] font-bold text-white">Scroll</span>
        <div className="w-[1px] h-12 bg-gradient-to-b from-white to-transparent"></div>
      </motion.div>
    </section>
  );
};

export default HeroSection;
