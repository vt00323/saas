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
    <section id="faq" className="py-24 md:py-32 px-6 bg-background relative overflow-hidden">
      <div className="max-w-4xl mx-auto relative z-10">
        <div className="text-center max-w-3xl mx-auto mb-20">
          <motion.div
            initial={{ opacity: 0, scale: 0.8 }}
            whileInView={{ opacity: 1, scale: 1 }}
            viewport={{ once: true }}
            className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-primary/10 text-primary border border-primary/20 mb-6"
          >
            <span className="text-[10px] font-black uppercase tracking-widest">Suporte e Dúvidas</span>
          </motion.div>
          <motion.h2
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            className="text-4xl md:text-5xl lg:text-6xl font-black mb-8 tracking-tight"
          >
            Tudo o que você <span className="text-gradient-gold">precisa saber</span>
          </motion.h2>
          <motion.p
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ delay: 0.1 }}
            className="text-lg md:text-xl text-muted-foreground leading-relaxed"
          >
            Transparência total. Se ainda tiver dúvidas, nosso suporte está pronto para ajudar.
          </motion.p>
        </div>

        <Accordion type="single" collapsible className="space-y-6">
          {faqs.map((faq, i) => (
            <motion.div
              key={i}
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: i * 0.05 }}
            >
              <AccordionItem
                value={`faq-${i}`}
                className="bg-secondary/50 border border-border/50 rounded-[2rem] px-8 py-2 transition-all duration-300 data-[state=open]:bg-background data-[state=open]:border-primary/30 data-[state=open]:shadow-2xl overflow-hidden group"
              >
                <AccordionTrigger className="text-left text-lg md:text-xl font-black hover:no-underline py-6 hover:text-primary transition-colors duration-300">
                  {faq.q}
                </AccordionTrigger>
                <AccordionContent className="text-muted-foreground text-base md:text-lg leading-relaxed pb-8 font-medium">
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
