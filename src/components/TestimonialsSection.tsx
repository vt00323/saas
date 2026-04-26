import { motion } from "framer-motion";
import { Star, Quote } from "lucide-react";

const testimonials = [
  {
    quote: "Desde que comecei a usar o OppsEvo, meus clientes agendam sozinhos e as faltas diminuíram muito com os lembretes no WhatsApp.",
    name: "Giovanelli Barber",
    role: "Proprietário",
  },
  {
    quote: "O controle financeiro mudou minha visão do negócio. Agora sei exatamente quanto cada profissional fatura e quanto pago de comissão.",
    name: "Espaço da Barba",
    role: "Gestor",
  },
  {
    quote: "A comanda digital é incrível. Fecho o atendimento com serviço e produto, tudo registrado. O relatório sai pronto no final do mês.",
    name: "Elite Barbershop",
    role: "Proprietário",
  },
];

const TestimonialsSection = () => {
  return (
    <section id="depoimentos" className="py-24 px-4 bg-[#050505]">
      <div className="max-w-7xl mx-auto">
        <div className="text-center mb-16">
          <motion.div
            initial={{ opacity: 0, scale: 0.8 }}
            whileInView={{ opacity: 1, scale: 1 }}
            viewport={{ once: true }}
            className="inline-block px-4 py-1.5 rounded-full bg-primary/10 border border-primary/20 text-primary text-[10px] font-bold uppercase tracking-[0.2em] mb-4"
          >
            Elite Barbershop
          </motion.div>
          <motion.h2
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            className="text-4xl sm:text-5xl font-[900] text-white tracking-tighter uppercase italic"
          >
            Quem manda no mercado <br />
            <span className="text-gradient-gold">usa OppsEvo</span>
          </motion.h2>
        </div>

        <div className="grid sm:grid-cols-2 md:grid-cols-3 gap-8">
          {testimonials.map((t, i) => (
            <motion.div
              key={i}
              initial={{ opacity: 0, y: 25 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: i * 0.1 }}
              className="bg-zinc-900 border border-white/5 rounded-[32px] p-8 relative overflow-hidden group hover:border-primary/20 transition-all duration-500"
            >
              <div className="absolute -top-4 -right-4 w-24 h-24 bg-primary/5 rounded-full blur-2xl group-hover:bg-primary/10 transition-colors"></div>
              
              <div className="flex gap-1 mb-6">
                {[...Array(5)].map((_, j) => (
                  <Star key={j} size={14} className="fill-primary text-primary" />
                ))}
              </div>

              <p className="text-zinc-300 text-lg font-medium leading-relaxed mb-8 italic">
                "{t.quote}"
              </p>

              <div className="flex items-center gap-4">
                <div className="w-12 h-12 rounded-2xl bg-zinc-800 flex items-center justify-center font-black text-primary text-xl border border-white/5">
                  {t.name[0]}
                </div>
                <div>
                  <p className="font-black text-white uppercase tracking-wider text-sm">{t.name}</p>
                  <p className="text-zinc-500 text-xs font-bold uppercase tracking-widest">{t.role}</p>
                </div>
              </div>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
};

export default TestimonialsSection;
