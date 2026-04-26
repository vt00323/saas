import { motion } from "framer-motion";
import {
  CalendarDays,
  DollarSign,
  Users,
  Bell,
  ShoppingBag,
  ClipboardList,
  Image,
  BarChart3,
  CreditCard,
} from "lucide-react";

const features = [
  {
    icon: CalendarDays,
    title: "Agendamento Online 24h",
    description: "Seus clientes agendam pelo celular ou computador, escolhendo serviço, profissional, data e horário — sem ligações.",
  },
  {
    icon: DollarSign,
    title: "Controle Financeiro Completo",
    description: "Faturamento, contas a pagar e receber, fluxo de caixa e relatórios detalhados para você tomar decisões com dados.",
  },
  {
    icon: Users,
    title: "Gestão de Profissionais",
    description: "Cadastre barbeiros, defina horários, bloqueie folgas e acompanhe o desempenho individual de cada um.",
  },
  {
    icon: ClipboardList,
    title: "Comandas Inteligentes",
    description: "Abra comandas por cliente, adicione serviços e produtos, e feche com o método de pagamento escolhido.",
  },
  {
    icon: ShoppingBag,
    title: "Catálogo de Produtos",
    description: "Cadastre produtos com foto, preço e estoque. Venda direto pelo sistema integrado às comandas.",
  },
  {
    icon: Bell,
    title: "Notificações via WhatsApp",
    description: "Lembretes automáticos de agendamento enviados por WhatsApp, reduzindo faltas e no-shows.",
  },
  {
    icon: Image,
    title: "Galeria de Cortes",
    description: "Mostre seu trabalho com fotos antes e depois. Destaque os melhores cortes para atrair novos clientes.",
  },
  {
    icon: CreditCard,
    title: "Pagamento Antecipado",
    description: "Exija sinal ou pagamento completo no momento do agendamento via PIX ou cartão pelo Mercado Pago.",
  },
  {
    icon: BarChart3,
    title: "Relatórios e Métricas",
    description: "Relatórios de faturamento, ticket médio, serviços mais vendidos e performance por profissional.",
  },
];

const FeaturesSection = () => {
  return (
    <section id="recursos" className="py-16 sm:py-20 px-4 sm:px-6">
      <div className="max-w-7xl mx-auto">
        <div className="text-center mb-12 sm:mb-16">
          <motion.span
            initial={{ opacity: 0, scale: 0.8 }}
            whileInView={{ opacity: 1, scale: 1 }}
            viewport={{ once: true }}
            transition={{ type: "spring", stiffness: 300 }}
            className="inline-block px-4 py-1.5 text-[10px] sm:text-xs font-semibold rounded-full bg-primary/10 text-primary border border-primary/20 mb-4 tracking-wide"
          >
            +9 Funcionalidades Integradas
          </motion.span>
          <motion.h2
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ type: "spring", stiffness: 120 }}
            className="text-2xl sm:text-3xl md:text-4xl font-extrabold mb-4"
          >
            Tudo Que Sua Barbearia Precisa{" "}
            <span className="text-gradient-gold">Em Um Só Lugar</span>
          </motion.h2>
          <motion.p
            initial={{ opacity: 0, y: 10 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            className="text-sm sm:text-base text-muted-foreground max-w-2xl mx-auto"
          >
            Do agendamento ao financeiro, do WhatsApp à galeria de cortes — controle total sem complicação.
          </motion.p>
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
          {features.map((f, i) => (
            <motion.div
              key={i}
              initial={{ opacity: 0, y: 25 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: i * 0.06, type: "spring", stiffness: 200, damping: 20 }}
              whileHover={{
                y: -6,
                scale: 1.02,
                transition: { type: "spring", stiffness: 400, damping: 15 },
              }}
              whileTap={{ scale: 0.98 }}
              className="bg-card border border-border rounded-2xl p-5 sm:p-6 hover:border-primary/40 hover:shadow-[0_16px_48px_-12px_hsl(var(--primary)/0.12)] transition-all duration-300 group cursor-pointer"
            >
              <motion.div
                className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center mb-3 group-hover:bg-primary/20 transition-colors duration-300"
                whileHover={{ rotate: [0, -10, 10, 0], transition: { duration: 0.5 } }}
              >
                <f.icon className="text-primary group-hover:scale-110 transition-transform duration-300" size={20} />
              </motion.div>
              <h3 className="text-sm sm:text-base font-bold mb-1.5 group-hover:text-primary transition-colors duration-300">{f.title}</h3>
              <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">{f.description}</p>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
};

export default FeaturesSection;
