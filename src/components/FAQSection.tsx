import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { motion } from "framer-motion";

const faqs = [
  {
    q: "Preciso instalar algum aplicativo?",
    a: "Não. O OppsEvo é 100% online e funciona direto no navegador do celular, tablet ou computador. Sem downloads.",
  },
  {
    q: "Meus clientes recebem lembrete do agendamento?",
    a: "Sim! Com o plano Profissional, o sistema envia lembretes automáticos via WhatsApp antes do horário marcado, reduzindo faltas.",
  },
  {
    q: "Posso cobrar antecipadamente pelo agendamento?",
    a: "Sim. Você pode configurar pagamento antecipado via PIX ou cartão pelo Mercado Pago — valor fixo ou percentual do serviço.",
  },
  {
    q: "Consigo gerenciar vários profissionais?",
    a: "Sim, no plano Profissional você pode cadastrar profissionais ilimitados, cada um com seus horários, folgas e serviços.",
  },
  {
    q: "O sistema calcula comissões automaticamente?",
    a: "Sim. O sistema gera relatórios de faturamento por profissional, facilitando o cálculo de comissões.",
  },
  {
    q: "Como funciona o sistema de comandas?",
    a: "Você abre uma comanda para o cliente, adiciona serviços e produtos, e fecha escolhendo a forma de pagamento. Tudo registrado automaticamente.",
  },
  {
    q: "Posso cancelar quando quiser?",
    a: "Sim, você pode cancelar sua assinatura a qualquer momento, sem multas ou burocracia.",
  },
  {
    q: "Funciona para salões e estúdios também?",
    a: "Sim! Apesar de ser focado em barbearias, o sistema funciona perfeitamente para salões de beleza, estúdios e outros estabelecimentos de serviços.",
  },
];

const FAQSection = () => {
  return (
    <section id="faq" className="py-16 sm:py-20 px-4 sm:px-6">
      <div className="max-w-3xl mx-auto">
        <div className="text-center mb-10 sm:mb-12">
          <motion.h2
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ type: "spring", stiffness: 120 }}
            className="text-2xl sm:text-3xl md:text-4xl font-extrabold mb-3"
          >
            Perguntas <span className="text-gradient-gold">Frequentes</span>
          </motion.h2>
          <motion.p
            initial={{ opacity: 0, y: 10 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            className="text-sm text-muted-foreground"
          >
            Tire suas dúvidas sobre o OppsEvo
          </motion.p>
        </div>

        <Accordion type="single" collapsible className="space-y-3">
          {faqs.map((faq, i) => (
            <motion.div
              key={i}
              initial={{ opacity: 0, x: -20 }}
              whileInView={{ opacity: 1, x: 0 }}
              viewport={{ once: true }}
              transition={{ delay: i * 0.06, type: "spring", stiffness: 200, damping: 20 }}
              whileHover={{
                x: 4,
                transition: { type: "spring", stiffness: 400, damping: 15 },
              }}
            >
              <AccordionItem
                value={`faq-${i}`}
                className="bg-card border border-border rounded-xl px-6 data-[state=open]:border-primary/30 hover:border-primary/20 transition-colors duration-300 data-[state=open]:shadow-[0_8px_30px_-12px_hsl(var(--primary)/0.1)]"
              >
                <AccordionTrigger className="text-left text-sm font-semibold hover:no-underline py-4 hover:text-primary transition-colors duration-300">
                  {faq.q}
                </AccordionTrigger>
                <AccordionContent className="text-muted-foreground text-sm pb-4">
                  {faq.a}
                </AccordionContent>
              </AccordionItem>
            </motion.div>
          ))}
        </Accordion>
      </div>
    </section>
  );
};

export default FAQSection;
