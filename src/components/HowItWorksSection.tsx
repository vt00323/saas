import { motion } from "framer-motion";
import { UserPlus, CalendarCheck, Zap, BarChart3 } from "lucide-react";

const steps = [
  { number: "01", icon: UserPlus, title: "Crie sua conta", description: "Cadastre a barbearia em minutos e configure profissionais, serviços e horários." },
  { number: "02", icon: CalendarCheck, title: "Clientes agendam online", description: "Compartilhe o link e deixe o cliente escolher serviço, profissional e horário." },
  { number: "03", icon: Zap, title: "Lembretes automáticos", description: "WhatsApp avisa antes do horário, reduzindo faltas e no-shows." },
  { number: "04", icon: BarChart3, title: "Gerencie em um painel", description: "Agendamentos, faturamento, comandas e equipe em tempo real." },
];

const HowItWorksSection = () => {
  return (
    <section id="como-funciona" className="py-20 sm:py-28 px-4 sm:px-6 border-t border-border/60">
      <div className="max-w-6xl mx-auto">
        <div className="max-w-2xl mb-12 sm:mb-16">
          <p className="text-xs sm:text-sm font-semibold tracking-[0.18em] uppercase text-primary mb-4">
            Como funciona
          </p>
          <h2 className="font-display text-3xl sm:text-4xl md:text-5xl font-semibold leading-tight mb-4">
            Em quatro passos, sua barbearia no controle.
          </h2>
        </div>

        <ol className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
          {steps.map((s, i) => (
            <motion.li
              key={s.number}
              initial={{ opacity: 0, y: 16 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: "-60px" }}
              transition={{ delay: i * 0.06, duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
              className="relative bg-card border border-border/70 rounded-xl p-6 hover:border-primary/40 transition-colors"
            >
              <div className="flex items-center gap-3 mb-4">
                <span className="text-xs font-bold text-primary bg-primary/10 w-8 h-8 rounded-md flex items-center justify-center">
                  {s.number}
                </span>
                <s.icon size={20} className="text-primary" />
              </div>
              <h3 className="text-base font-semibold mb-2">{s.title}</h3>
              <p className="text-sm text-muted-foreground leading-relaxed">{s.description}</p>
            </motion.li>
          ))}
        </ol>
      </div>
    </section>
  );
};

export default HowItWorksSection;
