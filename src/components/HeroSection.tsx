import { motion } from "framer-motion";
import { Link } from "react-router-dom";
import { ArrowRight, Star } from "lucide-react";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";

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
    <section className="relative pt-32 pb-20 px-6 overflow-hidden">
      <div className="max-w-5xl mx-auto text-center relative z-10">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
        >
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-secondary text-secondary-foreground text-xs font-medium mb-8 border border-border">
            <Star size={12} className="fill-current" />
            <span>Aprovado por +500 barbearias</span>
          </div>

          <h1 className="text-5xl md:text-7xl font-black tracking-tight mb-6 text-foreground leading-[1.1]">
            A gestão da sua barbearia <br />
            <span className="opacity-40 italic">evoluiu de verdade.</span>
          </h1>

          <p className="text-xl text-muted-foreground mb-10 max-w-2xl mx-auto leading-relaxed">
            Esqueça planilhas complicadas. Tenha agendamento online, financeiro e WhatsApp integrados em uma plataforma minimalista que foca no seu lucro.
          </p>

          <div className="flex flex-col sm:flex-row gap-4 justify-center items-center">
            <Link
              to={registerUrl}
              className="px-8 py-4 bg-primary text-primary-foreground font-bold rounded-full hover:scale-105 transition-transform shadow-lg text-lg flex items-center gap-2"
            >
              Começar Agora <ArrowRight size={20} />
            </Link>
            
            {trialEnabled && (
              <Link
                to="/registro?mode=barber&trial=true"
                className="px-8 py-4 bg-background text-foreground border border-border font-bold rounded-full hover:bg-secondary transition-colors text-lg"
              >
                Testar 7 dias grátis
              </Link>
            )}
          </div>
        </motion.div>

        {/* Floating Mockup Preview */}
        <motion.div
          initial={{ opacity: 0, y: 40 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3, duration: 0.8 }}
          className="mt-20 relative max-w-4xl mx-auto"
        >
          <div className="rounded-2xl border border-border shadow-2xl overflow-hidden bg-background p-2">
            <img 
              src="https://images.unsplash.com/photo-1585747860715-2ba37e788b70?auto=format&fit=crop&q=80&w=1200" 
              alt="Dashboard Preview" 
              className="rounded-xl w-full object-cover aspect-[16/9] grayscale hover:grayscale-0 transition-all duration-700"
            />
          </div>
          {/* Decorative badges */}
          <div className="absolute -top-6 -left-6 bg-primary text-primary-foreground px-4 py-2 rounded-lg font-bold shadow-xl rotate-[-5deg] hidden md:block">
            +40% Faturamento
          </div>
          <div className="absolute -bottom-6 -right-6 bg-foreground text-background px-4 py-2 rounded-lg font-bold shadow-xl rotate-[5deg] hidden md:block">
            Agendamento 24h
          </div>
        </motion.div>
      </div>
      
      {/* Subtle Grid Background */}
      <div className="absolute inset-0 -z-10 opacity-[0.03] pointer-events-none" 
           style={{ backgroundImage: 'radial-gradient(circle, currentColor 1px, transparent 1px)', backgroundSize: '32px 32px' }}>
      </div>
    </section>
  );
};

export default HeroSection;
