import { motion } from "framer-motion";
import { UserPlus, Link2, Bell, BarChart3 } from "lucide-react";

const steps = [
  { n: "01", icon: UserPlus, title: "Crie sua conta", body: "Cadastre a barbearia em minutos. Configure profissionais, serviços e horários." },
  { n: "02", icon: Link2, title: "Compartilhe o link", body: "Seus clientes agendam online escolhendo serviço, profissional e horário." },
  { n: "03", icon: Bell, title: "Lembretes automáticos", body: "WhatsApp avisa antes do horário e reduz faltas e no-shows." },
  { n: "04", icon: BarChart3, title: "Gerencie em um painel", body: "Agendamentos, faturamento, comandas e equipe em tempo real." },
];

const HowItWorksSection = () => {
  return (
    <section id="como-funciona" className="py-20 sm:py-28 px-5 sm:px-8 border-t border-border">
      <div className="max-w-7xl mx-auto">
        <div className="grid lg:grid-cols-12 gap-8 mb-12 sm:mb-16 items-end">
          <div className="lg:col-span-7">
            <p className="font-mono text-xs tracking-[0.2em] uppercase text-primary mb-4">03 · Como funciona</p>
            <h2 className="font-display text-3xl sm:text-4xl md:text-5xl leading-[1.05] tracking-tight">
              Quatro passos. Zero papel.
            </h2>
          </div>
          <p className="lg:col-span-5 text-base text-muted-foreground leading-relaxed">
            Da criação da conta ao painel de gestão. Sem instalação, sem fidelidade, ativação imediata.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-px bg-border border border-border">
          {steps.map((s, i) => (
            <motion.div
              key={s.n}
              initial={{ opacity: 0, y: 16 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: "-40px" }}
              transition={{ delay: i * 0.06, duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
              className="bg-background p-6 sm:p-8 relative"
            >
              <div className="flex items-center gap-3 mb-6">
                <span className="font-mono text-xs text-primary">{s.n}</span>
                <div className="flex-1 h-px bg-border" />
                <s.icon size={18} className="text-primary" />
              </div>
              <h3 className="text-base font-semibold mb-2">{s.title}</h3>
              <p className="text-sm text-muted-foreground leading-relaxed">{s.body}</p>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
};

export default HowItWorksSection;
