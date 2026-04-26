import { motion } from "framer-motion";
import { Link } from "react-router-dom";
import { ArrowRight, Sparkles } from "lucide-react";

const CTASection = () => {
  return (
    <section className="py-24 md:py-40 px-6 bg-background relative overflow-hidden">
      <div className="max-w-7xl mx-auto relative z-10">
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          whileInView={{ opacity: 1, scale: 1 }}
          viewport={{ once: true }}
          transition={{ duration: 1, ease: [0.16, 1, 0.3, 1] }}
          className="relative bg-primary rounded-[4rem] p-16 md:p-32 overflow-hidden shadow-[0_60px_120px_-20px_hsl(var(--primary)/0.5)]"
        >
          {/* Advanced Decorative Mesh */}
          <div className="absolute inset-0 z-0 pointer-events-none">
            <div className="absolute top-0 right-0 w-full h-full bg-gradient-to-br from-white/10 via-transparent to-black/20" />
            <div className="absolute -top-1/2 -right-1/4 w-[80%] h-[150%] bg-indigo-400/20 blur-[120px] rounded-full rotate-12" />
            <div className="absolute -bottom-1/2 -left-1/4 w-[60%] h-[120%] bg-purple-400/10 blur-[100px] rounded-full" />
          </div>
          
          <div className="max-w-4xl relative z-10">
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              className="inline-flex items-center gap-3 px-5 py-2 rounded-full bg-white/15 text-white border border-white/25 mb-10 backdrop-blur-md"
            >
              <Sparkles size={18} className="text-indigo-200" />
              <span className="text-xs font-black uppercase tracking-[0.25em]">Limited Opportunity</span>
            </motion.div>
            
            <motion.h2
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: 0.1 }}
              className="text-5xl md:text-7xl lg:text-8xl font-black text-white mb-10 tracking-tighter leading-[0.9] drop-shadow-2xl"
            >
              Evolve your vision <br />
              into reality.
            </motion.h2>
            
            <motion.p
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: 0.2 }}
              className="text-2xl md:text-3xl text-white/90 mb-16 font-medium leading-snug tracking-tight max-w-2xl"
            >
              Join the elite circle of founders who have reclaimed their time and multiplied their growth with OppsEvo.
            </motion.p>
            
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: 0.3 }}
              className="flex flex-col sm:flex-row gap-8 items-center"
            >
              <motion.div whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }} className="w-full sm:w-auto">
                <Link
                  to="/registro?mode=barber"
                  className="inline-flex items-center justify-center gap-4 px-12 py-7 bg-white text-primary font-black text-2xl rounded-3xl shadow-3xl hover:bg-indigo-50 transition-all duration-300 w-full sm:w-auto"
                >
                  Get Started Now
                  <ArrowRight size={28} />
                </Link>
              </motion.div>
              
              <div className="flex items-center gap-5 text-white/70 font-black text-xs uppercase tracking-[0.3em] px-4">
                <div className="w-12 h-[2px] bg-white/30" />
                No credit card required
              </div>
            </motion.div>
          </div>
          
          {/* High-End UI Floating Element */}
          <motion.div
            initial={{ opacity: 0, rotate: 10, x: 200 }}
            whileInView={{ opacity: 0.4, rotate: -8, x: 0 }}
            viewport={{ once: true }}
            transition={{ delay: 0.4, duration: 1.5, ease: [0.16, 1, 0.3, 1] }}
            className="absolute right-[-5%] top-1/2 -translate-y-1/2 hidden 2xl:block w-[600px] pointer-events-none"
          >
            <div className="bg-white/10 backdrop-blur-2xl border border-white/20 rounded-[3rem] p-12 shadow-[0_100px_200px_-50px_rgba(0,0,0,0.8)] scale-125">
              <div className="space-y-6">
                <div className="h-6 w-1/4 bg-white/30 rounded-full" />
                <div className="h-16 w-full bg-white/10 rounded-3xl" />
                <div className="h-16 w-full bg-white/10 rounded-3xl" />
                <div className="h-16 w-4/5 bg-white/10 rounded-3xl" />
                <div className="h-32 w-full bg-primary/40 rounded-3xl mt-12" />
              </div>
            </div>
          </motion.div>
        </motion.div>
      </div>
    </section>
  );
};

export default CTASection;