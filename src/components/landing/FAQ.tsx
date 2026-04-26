import { motion } from "framer-motion";
import { 
  Plus, 
  Minus 
} from "lucide-react";
import { useState } from "react";

const faqs = [
  {
    question: "O OppsEvo tem aplicativo?",
    answer: "Sim! O OppsEvo é um PWA (Progressive Web App), o que significa que você pode 'instalar' ele no seu celular direto pelo navegador, sem ocupar espaço da memória e com carregamento instantâneo."
  },
  {
    question: "Como funciona a taxa do WhatsApp?",
    answer: "Nós não cobramos por mensagem enviada. O recurso de notificações automáticas já está incluso nos planos profissionais sem custos adicionais ocultos."
  },
  {
    question: "Posso cancelar a qualquer momento?",
    answer: "Com certeza. Não acreditamos em fidelidade obrigatória. Você pode cancelar sua assinatura com um clique direto pelo painel de controle, sem multas ou burocracia."
  },
  {
    question: "O suporte é humanizado?",
    answer: "Sim! Nada de robôs que não entendem seu problema. Nosso time de especialistas atende via WhatsApp e e-mail de segunda a sábado em horário comercial."
  }
];

const FAQ = () => {
  const [openIndex, setOpenIndex] = useState<number | null>(0);

  return (
    <section id="faq" className="py-24 bg-background">
      <div className="container mx-auto px-6">
        <div className="max-w-3xl mx-auto">
          <div className="text-center mb-16">
            <h2 className="text-4xl font-black mb-4">Dúvidas frequentes</h2>
            <p className="text-muted-foreground">Tudo o que você precisa saber sobre o sistema.</p>
          </div>

          <div className="space-y-4">
            {faqs.map((faq, index) => (
              <div 
                key={index}
                className="rounded-3xl border border-white/5 bg-white/[0.01] overflow-hidden"
              >
                <button
                  onClick={() => setOpenIndex(openIndex === index ? null : index)}
                  className="w-full p-6 text-left flex items-center justify-between hover:bg-white/[0.03] transition-colors"
                >
                  <span className="text-lg font-bold">{faq.question}</span>
                  {openIndex === index ? <Minus size={20} /> : <Plus size={20} />}
                </button>
                {openIndex === index && (
                  <motion.div
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: "auto", opacity: 1 }}
                    className="px-6 pb-6 text-muted-foreground leading-relaxed"
                  >
                    {faq.answer}
                  </motion.div>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
};

export default FAQ;