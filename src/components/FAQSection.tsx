import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { motion } from "framer-motion";

const faqs = [
  { q: "Preciso instalar algum aplicativo?", a: "Não. O OppsEvo é 100% online e funciona direto no navegador do celular, tablet ou computador. Sem downloads." },
  { q: "Meus clientes recebem lembrete do agendamento?", a: "Sim! Com o plano Profissional, o sistema envia lembretes automáticos via WhatsApp antes do horário marcado, reduzindo faltas." },
  { q: "Posso cobrar antecipadamente pelo agendamento?", a: "Sim. Você pode configurar pagamento antecipado via PIX ou cartão pelo Mercado Pago — valor fixo ou percentual do serviço." },
  { q: "Consigo gerenciar vários profissionais?", a: "Sim, no plano Profissional você pode cadastrar profissionais ilimitados, cada um com seus horários, folgas e serviços." },
  { q: "O sistema calcula comissões automaticamente?", a: "Sim. O sistema gera relatórios de faturamento por profissional, facilitando o cálculo de comissões." },
  { q: "Como funciona o sistema de comandas?", a: "Você abre uma comanda para o cliente, adiciona serviços e produtos, e fecha escolhendo a forma de pagamento. Tudo registrado automaticamente." },
  { q: "Posso cancelar quando quiser?", a: "Sim, você pode cancelar sua assinatura a qualquer momento, sem multas ou burocracia." },
  { q: "Funciona para salões e estúdios também?", a: "Sim! Apesar de ser focado em barbearias, o sistema funciona perfeitamente para salões de beleza, estúdios e outros estabelecimentos de serviços." },
];

const FAQSection = () => {
  return (
    <section id="faq" className="py-20 sm:py-28 px-4 sm:px-6 border-t border-border/60">
      <div className="max-w-3xl mx-auto">
        <div className="max-w-2xl mb-10 sm:mb-12">
          <p className="text-xs sm:text-sm font-semibold tracking-[0.18em] uppercase text-primary mb-4">
            FAQ
          </p>
          <h2 className="font-display text-3xl sm:text-4xl font-semibold leading-tight mb-3">
            Perguntas frequentes.
          </h2>
        </div>

        <Accordion type="single" collapsible className="space-y-3">
          {faqs.map((faq, i) => (
            <motion.div
              key={i}
              initial={{ opacity: 0, y: 8 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: "-40px" }}
              transition={{ delay: i * 0.04, duration: 0.3 }}
            >
              <AccordionItem
                value={`faq-${i}`}
                className="bg-card/60 border border-border/70 rounded-xl px-6 data-[state=open]:border-primary/40 transition-colors"
              >
                <AccordionTrigger className="text-left text-sm font-semibold hover:no-underline py-4 hover:text-primary transition-colors">
                  {faq.q}
                </AccordionTrigger>
                <AccordionContent className="text-muted-foreground text-sm pb-4 leading-relaxed">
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
