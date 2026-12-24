import { motion } from "framer-motion";
import {
  CalendarDays,
  DollarSign,
  Users,
  Bell,
  ShoppingBag,
  ClipboardList,
  BarChart3,
  CreditCard,
  Image,
} from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";

const features = [
  { icon: CalendarDays, title: "Agendamento online 24h", description: "Clientes agendam pelo celular, escolhendo serviço, profissional e horário — sem ligações." },
  { icon: DollarSign, title: "Controle financeiro", description: "Faturamento, contas a pagar e receber, fluxo de caixa e relatórios para decisões com dados." },
  { icon: ClipboardList, title: "Comandas digitais", description: "Abra comandas por cliente, adicione serviços e produtos e feche com o método de pagamento." },
  { icon: Bell, title: "Lembretes no WhatsApp", description: "Notificações automáticas antes do horário, reduzindo faltas e no-shows." },
  { icon: CreditCard, title: "Pagamento antecipado", description: "Exija sinal ou pagamento completo via PIX ou cartão pelo Mercado Pago." },
  { icon: BarChart3, title: "Relatórios e métricas", description: "Faturamento, ticket médio, serviços mais vendidos e desempenho por profissional." },
];

const FeaturesSection = () => {
  return (
    <section id="recursos" className="py-20 sm:py-28 px-4 sm:px-6 border-t border-border/60">
      <div className="max-w-6xl mx-auto">
        <div className="max-w-2xl mb-12 sm:mb-16">
          <p className="text-xs sm:text-sm font-semibold tracking-[0.18em] uppercase text-primary mb-4">
            Recursos
          </p>
          <h2 className="font-display text-3xl sm:text-4xl md:text-5xl font-semibold leading-tight mb-4">
            Tudo que sua barbearia precisa, em um só lugar.
          </h2>
          <p className="text-base text-muted-foreground leading-relaxed">
            Do agendamento ao financeiro, do WhatsApp à galeria de cortes — controle total sem complicação.
          </p>
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
          {features.map((f, i) => (
            <motion.div
              key={f.title}
              initial={{ opacity: 0, y: 16 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: "-60px" }}
              transition={{ delay: i * 0.05, duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
            >
              <Card className="h-full bg-card/60 border-border/70 hover:border-primary/40 transition-colors">
                <CardContent className="p-6">
                  <f.icon size={22} className="text-primary mb-4" />
                  <h3 className="text-base font-semibold mb-2">{f.title}</h3>
                  <p className="text-sm text-muted-foreground leading-relaxed">{f.description}</p>
                </CardContent>
              </Card>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
};

export default FeaturesSection;
