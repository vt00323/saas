import { motion } from "framer-motion";
import {
  CalendarDays,
  DollarSign,
  Users,
  Bell,
  BarChart3,
  CreditCard,
  MessageSquare,
  Smartphone,
  Lock
} from "lucide-react";

const features = [
  {
    icon: CalendarDays,
    title: "Agenda Inteligente",
    description: "Seu cliente escolhe o horário e você só confirma. Simples assim.",
  },
  {
    icon: MessageSquare,
    title: "WhatsApp Automático",
    description: "Lembretes enviados sem você precisar digitar uma palavra.",
  },
  {
    icon: DollarSign,
    title: "Financeiro Real",
    description: "Saiba exatamente quanto entrou e quanto saiu no final do dia.",
  },
  {
    icon: Smartphone,
    title: "App no Celular",
    description: "Gerencie tudo de onde estiver, sem precisar de computador.",
  },
  {
    icon: CreditCard,
    title: "Sinal via PIX",
    description: "Garanta o compromisso do cliente com pagamento antecipado.",
  },
  {
    icon: Lock,
    title: "Segurança Total",
    description: "Seus dados e de seus clientes protegidos com criptografia.",
  },
];

const FeaturesSection = () => {
  return (
    <section id="recursos" className="py-24 px-6 bg-secondary/30">
      <div className="max-w-6xl mx-auto">
        <div className="mb-16">
          <h2 className="text-4xl font-black tracking-tight mb-4">
            Feito por quem entende de <br />
            <span className="opacity-40 italic">dia a dia de barbearia.</span>
          </h2>
          <p className="text-muted-foreground max-w-xl text-lg">
            Não somos apenas um software. Somos a ferramenta que organiza sua vida para você focar no que faz de melhor.
          </p>
        </div>

        <div className="grid md:grid-cols-3 gap-8">
          {features.map((f, i) => (
            <motion.div
              key={i}
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: i * 0.1 }}
              className="p-8 rounded-2xl bg-background border border-border hover:shadow-soft transition-all group"
            >
              <div className="w-12 h-12 rounded-xl bg-secondary flex items-center justify-center mb-6 group-hover:bg-primary group-hover:text-primary-foreground transition-colors">
                <f.icon size={24} />
              </div>
              <h3 className="text-xl font-bold mb-3">{f.title}</h3>
              <p className="text-muted-foreground leading-relaxed">{f.description}</p>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
};

export default FeaturesSection;
