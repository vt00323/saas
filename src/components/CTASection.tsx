import { motion } from "framer-motion";
import { Link } from "react-router-dom";
import { ArrowRight, Gift, CheckCircle2 } from "lucide-react";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";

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
    <section className="py-24 px-6">
      <div className="max-w-5xl mx-auto rounded-[2rem] bg-foreground text-background p-8 md:p-16 overflow-hidden relative">
        <div className="relative z-10 text-center">
          <h2 className="text-4xl md:text-6xl font-black tracking-tight mb-8 leading-[1.1]">
            Pronto para sair do papel <br />
            <span className="opacity-40 italic">e começar a evoluir?</span>
          </h2>
          
          <div className="flex flex-col sm:flex-row gap-6 justify-center items-center mb-12">
            <Link
              to={registerUrl}
              className="px-10 py-5 bg-background text-foreground font-bold rounded-full hover:scale-105 transition-all text-xl flex items-center gap-2"
            >
              Criar minha conta <ArrowRight size={22} />
            </Link>

            {trialEnabled && (
              <Link
                to="/registro?mode=barber&trial=true"
                className="text-background/70 font-bold hover:text-background transition-colors flex items-center gap-2 text-lg"
              >
                <Gift size={20} /> Começar teste grátis
              </Link>
            )}
          </div>

          <div className="flex flex-wrap justify-center gap-8 opacity-60">
            {["Sem fidelidade", "Suporte humano", "Cancelamento fácil"].map((text) => (
              <div key={text} className="flex items-center gap-2 text-sm font-medium">
                <CheckCircle2 size={16} />
                <span>{text}</span>
              </div>
            ))}
          </div>
        </div>
        
        {/* Subtle background element */}
        <div className="absolute top-0 right-0 w-64 h-64 bg-background/5 rounded-full -mr-32 -mt-32 blur-3xl"></div>
      </div>
    </section>
  );
};

export default CTASection;
