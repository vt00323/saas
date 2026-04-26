import { motion } from "framer-motion";
import { Link } from "react-router-dom";
import { ArrowRight, Sparkles } from "lucide-react";

const CTASection = () => {
  return (
    <section className="py-24 md:py-32 px-6 bg-background relative overflow-hidden">
      <div className="max-w-7xl mx-auto relative z-10">
        <motion.div
          initial={{ opacity: 0, scale: 0.9 }}
          whileInView={{ opacity: 1, scale: 1 }}
          viewport={{ once: true }}
          transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1] }}
          className="relative bg-primary rounded-[3rem] p-12 md:p-24 overflow-hidden shadow-[0_50px_100px_-20px_hsl(var(--primary)/0.4)]"
        >
          {/* Decorative elements */}
          <div className="absolute top-0 right-0 w-1/2 h-full bg-gradient-to-l from-white/10 to-transparent pointer-events-none" />
          <div className="absolute -bottom-24 -left-24 w-96 h-96 bg-white/5 rounded-full blur-3xl pointer-events-none" />
          
          <div className="max-w-3xl relative z-10">
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white/10 text-white border border-white/20 mb-8 backdrop-blur-sm"
            >
              <Sparkles size={16} />
              <span className="text-xs font-black uppercase tracking-widest">Oportunidade Única</span>
            </motion.div>
            
            <motion.h2
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: 0.1 }}
              className="text-4xl md:text-6xl lg:text-7xl font-black text-white mb-8 tracking-tight leading-[1.1]"
            >
              Pronto para evoluir sua barbearia hoje?
            </motion.h2>
            
            <motion.p
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: 0.2 }}
              className="text-xl md:text-2xl text-white/80 mb-12 font-medium leading-relaxed"
            >
              Junte-se a centenas de donos de barbearia que já recuperaram o controle do seu tempo e aumentaram seu faturamento com o OppsEvo.
            </motion.p>
            
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: 0.3 }}
              className="flex flex-col sm:flex-row gap-6"
            >
              <motion.div whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }}>
                <Link
                  to="/registro?mode=barber"
                  className="inline-flex items-center justify-center gap-3 px-10 py-5 bg-white text-primary font-black text-xl rounded-2xl shadow-2xl hover:bg-white/90 transition-all duration-300 w-full sm:w-auto"
                >
                  Criar Conta Grátis
                  <ArrowRight size={24} />
                </Link>
              </motion.div>
              
              <div className="flex items-center gap-4 text-white/60 font-bold text-sm uppercase tracking-widest px-4">
                <div className="w-8 h-[2px] bg-white/20" />
                Sem cartão de crédito
              </div>
            </motion.div>
          </div>
          
          {/* Floating UI Mockup element */}
          <motion.div
            initial={{ opacity: 0, x: 100 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true }}
            transition={{ delay: 0.4, duration: 1 }}
            className="absolute right-[-10%] top-1/2 -translate-y-1/2 hidden xl:block w-[500px]"
          >
            <div className="bg-white/5 backdrop-blur-md border border-white/10 rounded-3xl p-8 rotate-[-6deg] shadow-2xl scale-125">
              <div className="space-y-4">
                <div className="h-4 w-1/3 bg-white/20 rounded-full" />
                <div className="h-12 w-full bg-white/10 rounded-2xl" />
                <div className="h-12 w-full bg-white/10 rounded-2xl" />
                <div className="h-12 w-full bg-white/10 rounded-2xl" />
              </div>
            </div>
          </motion.div>
        </motion.div>
      </div>
    </section>
  );
};

export default CTASection;