import { motion } from "framer-motion";
import { Link } from "react-router-dom";
import { ArrowUpRight } from "lucide-react";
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
      } catch {
        // keep default off
      }
    };
    fetchConfig();
  }, []);

  return (
    <section className="py-20 sm:py-28 px-5 sm:px-8 border-t border-border">
      <div className="max-w-7xl mx-auto">
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: "-60px" }}
          transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
          className="grid lg:grid-cols-12 gap-8 items-end border-t border-border pt-10"
        >
          <div className="lg:col-span-8">
            <p className="font-mono text-xs tracking-[0.2em] uppercase text-primary mb-4">08 · Comece agora</p>
            <h2 className="font-display text-3xl sm:text-4xl md:text-5xl lg:text-6xl leading-[0.98] tracking-tight">
              Sua barbearia organizada hoje.
            </h2>
            <p className="text-base text-muted-foreground mt-5 max-w-xl leading-relaxed">
              Ativação imediata, sem fidelidade e com suporte humanizado. Um produto Source Foundry.
            </p>
          </div>
          <div className="lg:col-span-4 flex flex-col sm:flex-row lg:flex-col items-start gap-3 lg:items-stretch">
            <Link
              to={registerUrl}
              className="inline-flex items-center justify-center gap-2 px-6 py-3.5 font-semibold rounded-sm bg-primary text-primary-foreground hover:opacity-90 transition-opacity text-sm"
            >
              Criar conta agora <ArrowUpRight size={16} />
            </Link>
            {trialEnabled && (
              <Link
                to="/registro?mode=barber&trial=true"
                className="inline-flex items-center justify-center gap-2 px-6 py-3.5 font-semibold rounded-sm border border-border text-foreground hover:bg-secondary transition-colors text-sm"
              >
                Testar grátis primeiro
              </Link>
            )}
          </div>
        </motion.div>
      </div>
    </section>
  );
};

export default CTASection;
