import { motion } from "framer-motion";
import { Scissors, Wifi, Lock, MessageCircle } from "lucide-react";

const principles = [
  { n: "01", icon: Scissors, title: "Feito para barbearias", body: "Agenda, serviços, profissionais, comandas e produtos pensados para o dia a dia de quem corta cabelo e faz barba." },
  { n: "02", icon: Wifi, title: "100% online, sem instalação", body: "Acesse pelo navegador do celular ou computador. Nada para baixar, nada para atualizar." },
  { n: "03", icon: Lock, title: "Seus dados protegidos", body: "Autenticação robusta, controle de permissões e dados armazenados com segurança no Supabase." },
  { n: "04", icon: MessageCircle, title: "Suporte em português", body: "Atendimento humano, sem fidelidade e com cancelamento a qualquer momento." },
];

const PrinciplesSection = () => {
  return (
    <section id="principios" className="py-20 sm:py-28 px-5 sm:px-8 border-t border-border">
      <div className="max-w-7xl mx-auto">
        <div className="grid lg:grid-cols-12 gap-8 mb-12 sm:mb-16 items-end">
          <div className="lg:col-span-7">
            <p className="font-mono text-xs tracking-[0.2em] uppercase text-primary mb-4">06 · Princípios</p>
            <h2 className="font-display text-3xl sm:text-4xl md:text-5xl leading-[1.05] tracking-tight">
              O que você pode esperar da Barber Foundry.
            </h2>
          </div>
          <p className="lg:col-span-5 text-base text-muted-foreground leading-relaxed">
            Sem promessas vazias. Estes são os compromissos que sustentam o produto.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-px bg-border border border-border">
          {principles.map((p, i) => (
            <motion.div
              key={p.n}
              initial={{ opacity: 0, y: 16 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: "-40px" }}
              transition={{ delay: i * 0.06, duration: 0.4 }}
              className="bg-background p-6 sm:p-8"
            >
              <div className="flex items-center justify-between mb-8">
                <span className="font-mono text-xs text-muted-foreground/60">{p.n}</span>
                <p.icon size={20} className="text-primary" />
              </div>
              <h3 className="text-base font-semibold mb-2">{p.title}</h3>
              <p className="text-sm text-muted-foreground leading-relaxed">{p.body}</p>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
};

export default PrinciplesSection;
