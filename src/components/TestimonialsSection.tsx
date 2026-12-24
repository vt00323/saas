import { motion } from "framer-motion";
import { Star, Quote } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";

const testimonials = [
  {
    quote: "Desde que comecei a usar o Barber Foundry, meus clientes agendam sozinhos e as faltas diminuíram muito com os lembretes no WhatsApp.",
    name: "Giovanelli Barber",
    role: "Proprietário",
    since: "Cliente desde 2024",
  },
  {
    quote: "O controle financeiro mudou minha visão do negócio. Agora sei exatamente quanto cada profissional fatura e quanto pago de comissão.",
    name: "Espaço da Barba",
    role: "Gestor",
    since: "Cliente desde 2024",
  },
  {
    quote: "A comanda digital é incrível. Fecho o atendimento com serviço e produto, tudo registrado. O relatório sai pronto no final do mês.",
    name: "Elite Barbershop",
    role: "Proprietário",
    since: "Cliente desde 2023",
  },
];

const TestimonialsSection = () => {
  return (
    <section id="depoimentos" className="py-20 sm:py-28 px-4 sm:px-6 border-t border-border/60">
      <div className="max-w-6xl mx-auto">
        <div className="max-w-2xl mb-12 sm:mb-16">
          <p className="text-xs sm:text-sm font-semibold tracking-[0.18em] uppercase text-primary mb-4">
            Depoimentos
          </p>
          <h2 className="font-display text-3xl sm:text-4xl md:text-5xl font-semibold leading-tight mb-4">
            Quem usa, recomenda.
          </h2>
        </div>

        <div className="grid sm:grid-cols-2 md:grid-cols-3 gap-4 sm:gap-6">
          {testimonials.map((t, i) => (
            <motion.div
              key={t.name}
              initial={{ opacity: 0, y: 16 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: "-60px" }}
              transition={{ delay: i * 0.06, duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
            >
              <Card className="h-full bg-card/60 border-border/70">
                <CardContent className="p-6 flex flex-col h-full">
                  <Quote size={20} className="text-primary/30 mb-4" />
                  <p className="text-sm leading-relaxed text-foreground/90 mb-6 flex-1">
                    “{t.quote}”
                  </p>
                  <div className="flex items-center gap-3 pt-4 border-t border-border/60">
                    <div className="w-10 h-10 rounded-full bg-primary/15 flex items-center justify-center text-primary font-semibold text-sm">
                      {t.name[0]}
                    </div>
                    <div>
                      <p className="text-sm font-semibold">{t.name}</p>
                      <p className="text-xs text-muted-foreground">{t.role} · {t.since}</p>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
};

export default TestimonialsSection;
