import { motion } from "framer-motion";
import { Link } from "react-router-dom";
import { ArrowRight, Shield, Zap, HeartHandshake, Gift } from "lucide-react";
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
      } catch { /* silent */ }
    };
    fetchConfig();
  }, []);

  return (
    <section className="py-24 px-4 bg-[#050505] overflow-hidden">
      <motion.div
        initial={{ opacity: 0, scale: 0.9 }}
        whileInView={{ opacity: 1, scale: 1 }}
        viewport={{ once: true }}
        className="max-w-6xl mx-auto relative rounded-[40px] overflow-hidden border border-white/5 bg-zinc-900/50"
      >
        {/* Decorative elements */}
        <div className="absolute top-0 right-0 w-96 h-96 bg-primary/20 blur-[100px] -mr-48 -mt-48 rounded-full"></div>
        <div className="absolute bottom-0 left-0 w-96 h-96 bg-primary/10 blur-[100px] -ml-48 -mb-48 rounded-full"></div>

        <div className="relative z-10 p-8 sm:p-16 md:p-24 text-center">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            className="inline-block px-4 py-1.5 rounded-full bg-primary/10 border border-primary/20 text-primary text-xs font-bold uppercase tracking-[0.2em] mb-8"
          >
            Pronto para o próximo nível?
          </motion.div>
          
          <motion.h2
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ delay: 0.1 }}
            className="text-4xl sm:text-5xl md:text-7xl font-[900] text-white mb-8 tracking-tighter leading-[0.9] uppercase italic"
          >
            Chega de desculpas. <br />
            <span className="text-gradient-gold">Comece a lotar sua agenda</span>
          </motion.h2>

          <motion.p
            initial={{ opacity: 0 }}
            whileInView={{ opacity: 1 }}
            viewport={{ once: true }}
            transition={{ delay: 0.2 }}
            className="text-zinc-400 text-lg sm:text-xl mb-12 max-w-2xl mx-auto font-medium"
          >
            A única coisa entre você e uma barbearia de sucesso é a ferramenta certa. Comece agora e veja a diferença em 24 horas.
          </motion.p>

          <div className="flex flex-col sm:flex-row gap-6 justify-center items-center">
            <motion.div whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }}>
              <Link
                to={registerUrl}
                className="group relative px-12 py-6 bg-primary text-primary-foreground font-black rounded-2xl flex items-center justify-center gap-3 transition-all duration-300 text-lg uppercase tracking-wider"
              >
                Quero evoluir agora <ArrowRight size={22} strokeWidth={3} className="group-hover:translate-x-1 transition-transform" />
              </Link>
            </motion.div>

            {trialEnabled && (
              <motion.div whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }}>
                <Link
                  to="/registro?mode=barber&trial=true"
                  className="px-10 py-6 border-2 border-zinc-800 text-white font-bold rounded-2xl hover:bg-zinc-900 transition-all duration-300 text-center flex items-center justify-center gap-2 text-lg uppercase tracking-wider"
                >
                  <Gift size={20} /> Testar Grátis
                </Link>
              </motion.div>
            )}
          </div>

          <div className="mt-16 pt-16 border-t border-white/5 grid grid-cols-1 sm:grid-cols-3 gap-8">
            {benefits.map((b, i) => (
              <div key={i} className="flex flex-col items-center gap-3">
                <div className="w-12 h-12 rounded-xl bg-zinc-800 flex items-center justify-center">
                  <b.icon size={20} className="text-primary" />
                </div>
                <span className="text-zinc-500 font-bold uppercase text-xs tracking-widest">{b.text}</span>
              </div>
            ))}
          </div>
        </div>
      </motion.div>
    </section>
  );
};

export default CTASection;
