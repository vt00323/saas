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
    <section id="recursos" className="py-24 md:py-32 px-6 bg-secondary/30 relative overflow-hidden">
      {/* Subtle Background Detail */}
      <div className="absolute top-0 right-0 w-[500px] h-[500px] bg-primary/5 blur-[100px] -z-10" />
      
      <div className="max-w-7xl mx-auto">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-8 mb-20">
          <div className="max-w-2xl">
            <motion.div
              initial={{ opacity: 0, x: -20 }}
              whileInView={{ opacity: 1, x: 0 }}
              viewport={{ once: true }}
              className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-primary/10 text-primary border border-primary/20 mb-6"
            >
              <span className="text-[10px] font-black uppercase tracking-widest">Funcionalidades Premium</span>
            </motion.div>
            <motion.h2
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: 0.1 }}
              className="text-4xl md:text-5xl lg:text-6xl font-black mb-6 tracking-tight"
            >
              Engenharia de elite para sua <span className="text-gradient-primary">operação</span>
            </motion.h2>
            <motion.p
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: 0.2 }}
              className="text-lg md:text-xl text-muted-foreground leading-relaxed"
            >
              Não é apenas um sistema de agendamento. É a central de inteligência que escala o seu negócio enquanto você foca no que importa: a arte da barbearia.
            </motion.p>
          </div>
          <motion.div 
            initial={{ opacity: 0, scale: 0.9 }}
            whileInView={{ opacity: 1, scale: 1 }}
            viewport={{ once: true }}
            className="hidden lg:block pb-2"
          >
            <div className="bg-background border border-border p-6 rounded-3xl shadow-xl">
              <div className="flex items-center gap-4 mb-2">
                <div className="w-12 h-2 bg-primary rounded-full" />
                <div className="w-8 h-2 bg-muted rounded-full" />
              </div>
              <p className="text-xs font-bold text-muted-foreground uppercase tracking-tighter">Otimização de Fluxo</p>
            </div>
          </motion.div>
        </div>

        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-8">
          {features.map((f, i) => (
            <motion.div
              key={i}
              initial={{ opacity: 0, y: 30 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: i * 0.05 }}
              whileHover={{ y: -10 }}
              className="group relative bg-background border border-border/50 rounded-[2.5rem] p-10 hover:border-primary/30 hover:shadow-[0_30px_60px_-15px_hsl(var(--primary)/0.1)] transition-all duration-500 overflow-hidden"
            >
              <div className="absolute top-0 right-0 p-8 opacity-0 group-hover:opacity-100 transition-opacity duration-500">
                <div className="w-24 h-24 bg-primary/5 rounded-full blur-2xl" />
              </div>

              <div className="relative z-10">
                <div className="w-16 h-16 rounded-2xl bg-secondary flex items-center justify-center mb-8 group-hover:bg-primary group-hover:text-primary-foreground transition-all duration-500 group-hover:rotate-6 group-hover:scale-110">
                  <f.icon size={32} strokeWidth={1.5} />
                </div>
                <h3 className="text-2xl font-black mb-4 group-hover:text-primary transition-colors">{f.title}</h3>
                <p className="text-muted-foreground leading-relaxed font-medium">
                  {f.description}
                </p>
              </div>
              
              <div className="absolute bottom-0 left-0 w-full h-1 bg-gradient-to-r from-transparent via-primary/20 to-transparent scale-x-0 group-hover:scale-x-100 transition-transform duration-700" />
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
};

export default FeaturesSection;
