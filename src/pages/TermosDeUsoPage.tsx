import { motion } from "framer-motion";
import { Link } from "react-router-dom";
import { ArrowLeft } from "lucide-react";

const TermosDeUsoPage = () => {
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
          Termos de Uso
        </motion.h1>
        <p className="text-sm text-muted-foreground mb-8">Última atualização: {new Date().toLocaleDateString("pt-BR")}</p>

        <div className="prose prose-invert prose-sm max-w-none space-y-6">
          <section>
            <h2 className="text-lg font-bold text-foreground">1. Aceitação dos Termos</h2>
            <p className="text-muted-foreground leading-relaxed">
              Ao acessar e utilizar a plataforma Barber Foundry, você concorda em cumprir e estar vinculado a estes Termos de Uso. Se você não concorda com qualquer parte destes termos, não deverá utilizar nossos serviços.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-bold text-foreground">2. Descrição do Serviço</h2>
            <p className="text-muted-foreground leading-relaxed">
              A Barber Foundry é uma plataforma de gestão para barbearias e salões de beleza, oferecendo funcionalidades de agendamento online, gestão de profissionais, controle financeiro, notificações automatizadas e gestão de clientes.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-bold text-foreground">3. Cadastro e Conta</h2>
            <p className="text-muted-foreground leading-relaxed">
              Para utilizar os serviços, é necessário criar uma conta com informações verdadeiras e atualizadas. Você é responsável por manter a confidencialidade de suas credenciais de acesso e por todas as atividades realizadas em sua conta.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-bold text-foreground">4. Planos e Pagamentos</h2>
            <p className="text-muted-foreground leading-relaxed">
              Os serviços são oferecidos em diferentes planos com funcionalidades e preços variáveis. O pagamento deve ser realizado conforme o plano contratado. Em caso de inadimplência, o acesso poderá ser restringido após o período de carência estabelecido.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-bold text-foreground">5. Uso Aceitável</h2>
            <p className="text-muted-foreground leading-relaxed">
              Você concorda em não utilizar a plataforma para fins ilegais, não tentar acessar dados de outros estabelecimentos, não realizar engenharia reversa do sistema e não sobrecarregar intencionalmente os servidores.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-bold text-foreground">6. Propriedade Intelectual</h2>
            <p className="text-muted-foreground leading-relaxed">
              Todo o conteúdo, código-fonte, design e funcionalidades da plataforma são propriedade exclusiva da Barber Foundry. É proibida a reprodução, distribuição ou modificação sem autorização prévia por escrito.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-bold text-foreground">7. Limitação de Responsabilidade</h2>
            <p className="text-muted-foreground leading-relaxed">
              A Barber Foundry não se responsabiliza por danos indiretos, incidentais ou consequenciais decorrentes do uso ou impossibilidade de uso da plataforma. O serviço é fornecido "como está", sem garantias implícitas de adequação.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-bold text-foreground">8. Cancelamento</h2>
            <p className="text-muted-foreground leading-relaxed">
              Você pode cancelar sua assinatura a qualquer momento. Após o cancelamento, o acesso será mantido até o final do período já pago. Não há multas por cancelamento.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-bold text-foreground">9. Alterações nos Termos</h2>
            <p className="text-muted-foreground leading-relaxed">
              Reservamo-nos o direito de modificar estes termos a qualquer momento. Alterações significativas serão comunicadas por e-mail ou notificação na plataforma com antecedência mínima de 30 dias.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-bold text-foreground">10. Foro</h2>
            <p className="text-muted-foreground leading-relaxed">
              Fica eleito o foro da comarca da sede da empresa para dirimir quaisquer questões decorrentes destes Termos de Uso, com renúncia expressa a qualquer outro, por mais privilegiado que seja.
            </p>
          </section>
        </div>
      </div>
    </div>
  );
};

export default TermosDeUsoPage;
