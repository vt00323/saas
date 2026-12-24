import { motion } from "framer-motion";
import { Link } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";

const faqs = [
  {
    q: "Como funciona o agendamento online?",
    a: "Seus clientes acessam a página da sua barbearia pelo link exclusivo, escolhem o profissional, serviço, data e horário disponível. Tudo automático, sem necessidade de ligar ou enviar mensagem."
  },
  {
    q: "Posso usar em mais de uma barbearia?",
    a: "Sim! Cada barbearia tem seu próprio painel e dados isolados. Um usuário pode gerenciar múltiplos estabelecimentos a partir da mesma conta."
  },
  {
    q: "Como recebo os pagamentos?",
    a: "A plataforma suporta PIX e Mercado Pago. Os pagamentos das assinaturas são processados automaticamente e você acompanha tudo pelo painel financeiro."
  },
  {
    q: "Posso cancelar a qualquer momento?",
    a: "Sim, sem multas. Você mantém o acesso até o final do período já pago. Basta acessar seu painel administrativo para cancelar."
  },
  {
    q: "Os dados dos meus clientes estão seguros?",
    a: "Absolutamente. Utilizamos criptografia, isolamento de dados por barbearia (multi-tenant), políticas de segurança em nível de banco de dados e logs de auditoria. Seus dados nunca são compartilhados entre estabelecimentos."
  },
  {
    q: "Tem notificação por WhatsApp?",
    a: "Sim! Dependendo do seu plano, o sistema envia lembretes automáticos de agendamento, confirmações e avisos de cancelamento diretamente no WhatsApp do cliente."
  },
  {
    q: "Como funciona o período de teste?",
    a: "Alguns planos oferecem teste gratuito por tempo limitado. Durante o período, você tem acesso completo às funcionalidades do plano escolhido sem nenhum custo."
  },
  {
    q: "Posso personalizar a página da minha barbearia?",
    a: "Sim! Você pode configurar nome, logo, descrição, horário de funcionamento, Instagram, endereço e métodos de pagamento aceitos diretamente pelo painel administrativo."
  },
  {
    q: "O que acontece se eu atrasar o pagamento?",
    a: "Após o vencimento, existe um período de carência configurável. Se o pagamento não for regularizado, o acesso ao painel pode ser restringido até a quitação."
  },
  {
    q: "Como faço para criar minha barbearia na plataforma?",
    a: "Basta criar uma conta, escolher um plano e seguir o passo a passo para cadastrar sua barbearia. Em poucos minutos seu estabelecimento estará online e pronto para receber agendamentos."
  },
];

const FAQPublicPage = () => {
  return (
    <div className="min-h-screen bg-background text-foreground">
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-10 sm:py-16">
        <Link to="/" className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-primary transition-colors mb-8">
          <ArrowLeft size={16} />
          Voltar ao início
        </Link>

        <motion.h1
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="text-3xl sm:text-4xl font-extrabold mb-2"
        >
          Perguntas Frequentes
        </motion.h1>
        <p className="text-sm text-muted-foreground mb-8">Tire suas dúvidas sobre a plataforma Barber Foundry.</p>

        <Accordion type="single" collapsible className="space-y-2">
          {faqs.map((faq, i) => (
            <motion.div
              key={i}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.05 }}
            >
              <AccordionItem value={`faq-${i}`} className="border border-border rounded-xl px-4 bg-card">
                <AccordionTrigger className="text-sm font-semibold text-foreground hover:text-primary transition-colors">
                  {faq.q}
                </AccordionTrigger>
                <AccordionContent className="text-sm text-muted-foreground leading-relaxed">
                  {faq.a}
                </AccordionContent>
              </AccordionItem>
            </motion.div>
          ))}
        </Accordion>
      </div>
    </div>
  );
};

export default FAQPublicPage;
