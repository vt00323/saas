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
    <section id="faq" className="py-24 md:py-40 px-6 bg-background relative overflow-hidden">
      {/* Background Decor */}
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-full max-w-7xl h-full pointer-events-none">
        <div className="absolute top-[20%] left-[-10%] w-64 h-64 bg-primary/5 blur-[80px]" />
        <div className="absolute bottom-[20%] right-[-10%] w-96 h-96 bg-primary/5 blur-[100px]" />
      </div>

      <div className="max-w-4xl mx-auto relative z-10">
        <div className="text-center max-w-3xl mx-auto mb-24">
          <motion.div
            initial={{ opacity: 0, scale: 0.9 }}
            whileInView={{ opacity: 1, scale: 1 }}
            viewport={{ once: true }}
            className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full glass-card text-primary mb-10 border border-primary/20"
          >
            <span className="text-[10px] font-bold tracking-[0.2em] uppercase">Knowledge Base</span>
          </motion.div>
          <motion.h2
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            className="text-5xl md:text-6xl font-black mb-8 tracking-tighter"
          >
            Everything you <span className="text-gradient-primary">need to know</span>
          </motion.h2>
          <motion.p
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ delay: 0.1 }}
            className="text-xl md:text-2xl text-muted-foreground leading-relaxed font-medium tracking-tight"
          >
            Total transparency. If you still have questions, our elite support team is ready to assist.
          </motion.p>
        </div>

        <Accordion type="single" collapsible className="space-y-6">
          {faqs.map((faq, i) => (
            <motion.div
              key={i}
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: i * 0.05, duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
            >
              <AccordionItem
                value={`faq-${i}`}
                className="glass-card border-white/5 rounded-[2.5rem] px-10 py-2 transition-all duration-500 data-[state=open]:bg-white/[0.03] data-[state=open]:border-primary/40 data-[state=open]:shadow-2xl overflow-hidden group"
              >
                <AccordionTrigger className="text-left text-xl md:text-2xl font-black hover:no-underline py-8 hover:text-primary transition-colors duration-300 tracking-tight">
                  {faq.q}
                </AccordionTrigger>
                <AccordionContent className="text-muted-foreground text-lg md:text-xl leading-relaxed pb-10 font-medium tracking-tight opacity-80">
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
