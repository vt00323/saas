import { motion } from "framer-motion";
import { Link } from "react-router-dom";
import { ArrowLeft } from "lucide-react";

const PoliticaPrivacidadePage = () => {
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
          Política de Privacidade
        </motion.h1>
        <p className="text-sm text-muted-foreground mb-8">Última atualização: {new Date().toLocaleDateString("pt-BR")}</p>

        <div className="prose prose-invert prose-sm max-w-none space-y-6">
          <section>
            <h2 className="text-lg font-bold text-foreground">1. Dados Coletados</h2>
            <p className="text-muted-foreground leading-relaxed">
              Coletamos os seguintes dados pessoais: nome completo, e-mail, telefone, data de nascimento (opcional) e dados de agendamentos realizados. Para estabelecimentos, coletamos também informações comerciais como nome da barbearia, endereço e dados financeiros de cobrança.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-bold text-foreground">2. Finalidade do Tratamento</h2>
            <p className="text-muted-foreground leading-relaxed">
              Os dados são utilizados exclusivamente para: prestação dos serviços contratados, envio de notificações de agendamento, processamento de pagamentos, comunicações de suporte e melhorias na plataforma.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-bold text-foreground">3. Base Legal (LGPD)</h2>
            <p className="text-muted-foreground leading-relaxed">
              O tratamento de dados pessoais é realizado com base no consentimento do titular (Art. 7º, I da LGPD), na execução do contrato (Art. 7º, V) e no legítimo interesse do controlador (Art. 7º, IX), conforme aplicável.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-bold text-foreground">4. Compartilhamento de Dados</h2>
            <p className="text-muted-foreground leading-relaxed">
              Seus dados não são vendidos ou compartilhados com terceiros para fins de marketing. Dados podem ser compartilhados com processadores de pagamento (Mercado Pago) e serviços de comunicação (WhatsApp/Evolution API) estritamente para a prestação do serviço.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-bold text-foreground">5. Isolamento Multi-Tenant</h2>
            <p className="text-muted-foreground leading-relaxed">
              Cada barbearia opera em um ambiente isolado. Os dados de clientes, agendamentos e transações de uma barbearia não são acessíveis por outras barbearias na plataforma. Este isolamento é garantido por políticas de segurança em nível de banco de dados (Row Level Security).
            </p>
          </section>

          <section>
            <h2 className="text-lg font-bold text-foreground">6. Segurança dos Dados</h2>
            <p className="text-muted-foreground leading-relaxed">
              Implementamos medidas técnicas e organizacionais para proteger seus dados, incluindo: criptografia em trânsito (TLS/HTTPS), políticas de acesso granular, sanitização de inputs, logs de auditoria, timeout por inatividade e autenticação robusta.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-bold text-foreground">7. Seus Direitos (LGPD)</h2>
            <p className="text-muted-foreground leading-relaxed">
              Você tem direito a: acessar seus dados, corrigir informações incorretas, solicitar a exclusão dos seus dados, revogar o consentimento e exportar seus dados em formato portável. Estas solicitações podem ser feitas através do seu perfil na plataforma ou via contato direto.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-bold text-foreground">8. Retenção de Dados</h2>
            <p className="text-muted-foreground leading-relaxed">
              Seus dados são mantidos enquanto sua conta estiver ativa. Após a exclusão da conta, os dados são removidos em até 30 dias, exceto quando a retenção for necessária para cumprimento de obrigações legais ou fiscais.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-bold text-foreground">9. Cookies</h2>
            <p className="text-muted-foreground leading-relaxed">
              Utilizamos cookies e armazenamento local (localStorage) exclusivamente para manutenção da sessão do usuário e preferências de tema. Não utilizamos cookies de rastreamento ou publicidade.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-bold text-foreground">10. Contato do Encarregado (DPO)</h2>
            <p className="text-muted-foreground leading-relaxed">
              Para dúvidas sobre privacidade e proteção de dados, entre em contato com nosso Encarregado de Proteção de Dados através do e-mail disponível na seção de suporte da plataforma.
            </p>
          </section>
        </div>
      </div>
    </div>
  );
};

export default PoliticaPrivacidadePage;
