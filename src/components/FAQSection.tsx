import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";

const faqs = [
  { q: "Preciso instalar algum aplicativo?", a: "Não. O Barber Foundry é 100% online e funciona direto no navegador do celular, tablet ou computador. Sem downloads." },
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
    <section id="faq" className="py-20 sm:py-28 px-5 sm:px-8 border-t border-border">
      <div className="max-w-7xl mx-auto grid lg:grid-cols-12 gap-8">
        <div className="lg:col-span-4">
          <p className="font-mono text-xs tracking-[0.2em] uppercase text-primary mb-4">07 · FAQ</p>
          <h2 className="font-display text-3xl sm:text-4xl leading-[1.05] tracking-tight mb-4">
            Perguntas frequentes.
          </h2>
          <p className="text-sm text-muted-foreground leading-relaxed">
            Não encontrou o que procurava? Fale com o suporte pelo e-mail de atendimento.
          </p>
        </div>
        <div className="lg:col-span-8">
          <Accordion type="single" collapsible className="divide-y divide-border border-y border-border">
            {faqs.map((faq, i) => (
              <AccordionItem key={i} value={`faq-${i}`} className="border-0">
                <AccordionTrigger className="text-left text-sm sm:text-base font-medium hover:no-underline py-4 hover:text-primary transition-colors [&[data-state=open]>svg]:text-primary">
                  <span className="flex items-baseline gap-4">
                    <span className="font-mono text-xs text-muted-foreground/50">{String(i + 1).padStart(2, "0")}</span>
                    {faq.q}
                  </span>
                </AccordionTrigger>
                <AccordionContent className="text-muted-foreground text-sm pb-4 leading-relaxed pl-8">
                  {faq.a}
                </AccordionContent>
              </AccordionItem>
            ))}
          </Accordion>
        </div>
      </div>
    </section>
  );
};

export default FAQSection;
