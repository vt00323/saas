import { motion } from "framer-motion";
import {
  CalendarDays,
  DollarSign,
  ClipboardList,
  Bell,
  CreditCard,
  BarChart3,
  Users,
  ShoppingBag,
} from "lucide-react";

const features = [
  { n: "01", icon: CalendarDays, title: "Agendamento online 24h", body: "Clientes escolhem serviço, profissional, data e horário pelo celular. Sem ligações, sem conflito de agenda.", span: "lg:col-span-7" },
  { n: "02", icon: DollarSign, title: "Financeiro completo", body: "Faturamento, contas a pagar/receber, fluxo de caixa e relatórios por profissional.", span: "lg:col-span-5" },
  { n: "03", icon: ClipboardList, title: "Comandas digitais", body: "Abra comanda, adicione serviços e produtos, feche com o método de pagamento.", span: "lg:col-span-4" },
  { n: "04", icon: Bell, title: "Lembretes via WhatsApp", body: "Notificações automáticas antes do horário reduzem faltas e no-shows.", span: "lg:col-span-4" },
  { n: "05", icon: CreditCard, title: "Pagamento antecipado", body: "Exija sinal ou pagamento completo via PIX ou cartão pelo Mercado Pago.", span: "lg:col-span-4" },
  { n: "06", icon: BarChart3, title: "Relatórios e métricas", body: "Ticket médio, serviços mais vendidos, desempenho por profissional.", span: "lg:col-span-6" },
  { n: "07", icon: Users, title: "Gestão de profissionais", body: "Horários, folgas, serviços e desempenho individual por barbeiro.", span: "lg:col-span-6" },
  { n: "08", icon: ShoppingBag, title: "Catálogo de produtos", body: "Produtos com foto, preço e estoque integrados às comandas.", span: "lg:col-span-12" },
];

const FeaturesSection = () => {
  return (
    <section id="recursos" className="py-20 sm:py-28 px-5 sm:px-8 border-t border-border">
      <div className="max-w-7xl mx-auto">
        <div className="grid lg:grid-cols-12 gap-8 mb-12 sm:mb-16 items-end">
          <div className="lg:col-span-7">
            <p className="font-mono text-xs tracking-[0.2em] uppercase text-primary mb-4">02 · Recursos</p>
            <h2 className="font-display text-3xl sm:text-4xl md:text-5xl leading-[1.05] tracking-tight">
              Um sistema que cobre a operação inteira da barbearia.
            </h2>
          </div>
          <p className="lg:col-span-5 text-base text-muted-foreground leading-relaxed">
            Do agendamento ao financeiro, do WhatsApp à galeria de cortes. Cada recurso foi pensado
            para reduzir trabalho manual e dar visibilidade ao dono.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-px bg-border border border-border">
          {features.map((f, i) => (
            <motion.div
              key={f.title}
              initial={{ opacity: 0 }}
              whileInView={{ opacity: 1 }}
              viewport={{ once: true, margin: "-40px" }}
              transition={{ delay: i * 0.04, duration: 0.4 }}
              className={`${f.span} bg-background p-6 sm:p-8 hover:bg-card/40 transition-colors`}
            >
              <div className="flex items-start justify-between mb-6">
                <span className="font-mono text-xs text-muted-foreground/60">{f.n}</span>
                <f.icon size={20} className="text-primary" />
              </div>
              <h3 className="text-lg font-semibold mb-2">{f.title}</h3>
              <p className="text-sm text-muted-foreground leading-relaxed">{f.body}</p>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
};

export default FeaturesSection;
