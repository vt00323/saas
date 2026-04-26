import { motion } from "framer-motion";
import { 
  CalendarDays, 
  Zap, 
  ShieldCheck, 
  MessageSquare, 
  BarChart3, 
  CreditCard,
  Smartphone,
  Users2,
  Package
} from "lucide-react";

const features = [
  {
    icon: CalendarDays,
    title: "Agenda Inteligente",
    description: "Agendamento online 24h que trabalha por você. Seus clientes marcam sozinhos em segundos."
  },
  {
    icon: MessageSquare,
    title: "WhatsApp Automático",
    description: "Lembretes e confirmações enviadas direto para o celular do cliente. Reduza faltas em até 80%."
  },
  {
    icon: BarChart3,
    title: "Financeiro VIP",
    description: "Controle cada centavo. Fluxo de caixa, comissões de barbeiros e relatórios de lucratividade."
  },
  {
    icon: Package,
    title: "Estoque e Vendas",
    description: "Venda produtos e serviços em uma única comanda. Controle de estoque automatizado."
  },
  {
    icon: Users2,
    title: "CRM de Clientes",
    description: "Saiba quem são seus clientes mais fiéis. Histórico completo e preferências gravadas."
  },
  {
    icon: ShieldCheck,
    title: "Segurança Total",
    description: "Seus dados estão protegidos com criptografia de ponta e backups automáticos diários."
  }
];

const Features = () => {
  return (
    <section id="features" className="py-24 bg-background relative">
      <div className="container mx-auto px-6">
        <div className="max-w-3xl mb-20">
          <motion.div
            initial={{ opacity: 0, x: -20 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true }}
          >
            <h2 className="text-4xl md:text-5xl font-black tracking-tight mb-6">
              Tudo o que você precisa <br />
              <span className="text-primary">em uma só plataforma.</span>
            </h2>
            <p className="text-lg text-muted-foreground leading-relaxed">
              Desenvolvido ouvindo centenas de barbeiros. O OppsEvo elimina a burocracia para você focar no que importa: a sua arte.
            </p>
          </motion.div>
        </div>

        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-8">
          {features.map((feature, index) => (
            <motion.div
              key={feature.title}
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: index * 0.1 }}
              className="p-8 rounded-3xl border border-white/5 bg-white/[0.02] hover:bg-white/[0.04] transition-colors group"
            >
              <div className="w-12 h-12 rounded-2xl bg-primary/10 flex items-center justify-center mb-6 group-hover:scale-110 transition-transform">
                <feature.icon size={24} className="text-primary" />
              </div>
              <h3 className="text-xl font-bold mb-4">{feature.title}</h3>
              <p className="text-muted-foreground leading-relaxed">
                {feature.description}
              </p>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
};

export default Features;