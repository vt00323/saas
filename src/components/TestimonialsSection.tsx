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
    <section id="depoimentos" className="py-16 sm:py-20 px-4 sm:px-6">
      <div className="max-w-7xl mx-auto">
        <div className="text-center mb-10 sm:mb-12">
          <motion.h2
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ type: "spring", stiffness: 120 }}
            className="text-2xl sm:text-3xl md:text-4xl font-extrabold mb-3"
          >
            Quem Usa, <span className="text-gradient-gold">Recomenda</span>
          </motion.h2>
          <motion.p
            initial={{ opacity: 0, y: 10 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            className="text-sm text-muted-foreground"
          >
            Veja o que nossos clientes dizem sobre o OppsEvo
          </motion.p>
        </div>

        <div className="grid sm:grid-cols-2 md:grid-cols-3 gap-4 sm:gap-6">
          {testimonials.map((t, i) => (
            <motion.div
              key={i}
              initial={{ opacity: 0, y: 25 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: i * 0.15, type: "spring", stiffness: 200, damping: 20 }}
              whileHover={{
                y: -6,
                scale: 1.03,
                transition: { type: "spring", stiffness: 400, damping: 15 },
              }}
              whileTap={{ scale: 0.98 }}
              className="bg-card border border-border rounded-2xl p-5 sm:p-6 hover:border-primary/40 hover:shadow-[0_16px_48px_-12px_hsl(var(--primary)/0.12)] transition-all duration-300 relative cursor-pointer group"
            >
              <Quote size={20} className="text-primary/20 absolute top-4 right-4 group-hover:text-primary/40 transition-colors duration-300" />
              <div className="flex gap-1 mb-4">
                {[...Array(5)].map((_, j) => (
                  <motion.div
                    key={j}
                    initial={{ opacity: 0, scale: 0 }}
                    whileInView={{ opacity: 1, scale: 1 }}
                    viewport={{ once: true }}
                    transition={{ delay: i * 0.15 + j * 0.05, type: "spring", stiffness: 500 }}
                  >
                    <Star size={14} className="fill-amber-400 text-amber-400" />
                  </motion.div>
                ))}
              </div>
              <p className="text-foreground mb-5 leading-relaxed text-sm">"{t.quote}"</p>
              <div className="flex items-center gap-3">
                <motion.div
                  className="w-10 h-10 rounded-full bg-gradient-gold flex items-center justify-center text-primary-foreground font-bold text-sm"
                  whileHover={{ scale: 1.15, rotate: 5, transition: { type: "spring", stiffness: 400 } }}
                >
                  {t.name[0]}
                </motion.div>
                <div>
                  <p className="font-semibold text-sm text-foreground group-hover:text-primary transition-colors duration-300">{t.name}</p>
                  <p className="text-xs text-muted-foreground">{t.role}</p>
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
