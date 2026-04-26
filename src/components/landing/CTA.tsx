import { motion } from "framer-motion";
import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";

const CTA = () => {
  return (
    <section className="py-24 container mx-auto px-6">
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        whileInView={{ opacity: 1, scale: 1 }}
        viewport={{ once: true }}
        className="relative rounded-[3rem] bg-primary overflow-hidden p-12 md:p-24 text-center text-primary-foreground"
      >
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_right,rgba(255,255,255,0.2),transparent)]" />
        <div className="relative z-10 max-w-3xl mx-auto">
          <h2 className="text-4xl md:text-6xl font-black tracking-tight mb-8">
            Pronto para o próximo nível da sua barbearia?
          </h2>
          <p className="text-xl opacity-90 mb-12">
            Junte-se a milhares de empreendedores que transformaram sua gestão com o OppsEvo. Setup rápido, interface intuitiva e resultados imediatos.
          </p>
          <div className="flex flex-col sm:flex-row gap-4 justify-center">
            <Link
              to="/registro?mode=barber"
              className="px-10 py-5 bg-white text-primary font-black rounded-full text-lg hover:scale-105 transition-all shadow-2xl"
            >
              Começar Agora
            </Link>
            <Link
              to="/login"
              className="px-10 py-5 bg-primary-foreground/10 text-white font-black rounded-full text-lg hover:bg-primary-foreground/20 transition-all border border-white/20"
            >
              Falar com Consultor
            </Link>
          </div>
        </div>
      </motion.div>
    </section>
  );
};

export default CTA;