import { motion } from "framer-motion";
import { ArrowRight, CheckCircle2 } from "lucide-react";

const StorySection = ({ 
  title, 
  subtitle, 
  description, 
  image, 
  reverse = false, 
  tag,
  points = []
}: { 
  title: string; 
  subtitle: string; 
  description: string; 
  image: string; 
  reverse?: boolean; 
  tag: string;
  points?: string[]
}) => (
  <div className={`flex flex-col ${reverse ? 'lg:flex-row-reverse' : 'lg:flex-row'} items-center gap-12 lg:gap-24 py-24`}>
    <motion.div 
      initial={{ opacity: 0, x: reverse ? 50 : -50 }}
      whileInView={{ opacity: 1, x: 0 }}
      viewport={{ once: true }}
      transition={{ duration: 0.8 }}
      className="flex-1 space-y-6"
    >
      <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-primary/10 border border-primary/20 text-primary text-[10px] font-bold uppercase tracking-widest">
        {tag}
      </div>
      <h2 className="text-4xl sm:text-5xl md:text-6xl font-[900] text-white tracking-tighter leading-[0.9] uppercase italic">
        {title} <br />
        <span className="text-gradient-gold">{subtitle}</span>
      </h2>
      <p className="text-zinc-400 text-lg leading-relaxed font-medium max-w-xl">
        {description}
      </p>
      
      <div className="space-y-3 pt-4">
        {points.map((point, i) => (
          <div key={i} className="flex items-center gap-3 text-zinc-300">
            <CheckCircle2 size={18} className="text-primary shrink-0" />
            <span className="font-bold text-sm uppercase tracking-wide">{point}</span>
          </div>
        ))}
      </div>

      <div className="pt-6">
        <button className="flex items-center gap-2 text-white font-black uppercase tracking-widest text-sm group">
          Saiba mais <ArrowRight size={18} className="group-hover:translate-x-2 transition-transform" />
        </button>
      </div>
    </motion.div>

    <motion.div 
      initial={{ opacity: 0, scale: 0.8 }}
      whileInView={{ opacity: 1, scale: 1 }}
      viewport={{ once: true }}
      transition={{ duration: 0.8 }}
      className="flex-1 relative group"
    >
      <div className="absolute inset-0 bg-primary/20 blur-[80px] rounded-full opacity-0 group-hover:opacity-100 transition-opacity duration-700"></div>
      <div className="relative rounded-[40px] overflow-hidden border border-white/10 bg-zinc-900 shadow-2xl">
        <img src={image} alt={title} className="w-full aspect-[4/3] object-cover opacity-80 group-hover:opacity-100 transition-opacity" />
        <div className="absolute inset-0 bg-gradient-to-t from-black via-transparent to-transparent"></div>
      </div>
    </motion.div>
  </div>
);

const HowItWorksSection = () => {
  return (
    <section id="como-funciona" className="py-12 px-4 bg-[#050505]">
      <div className="max-w-7xl mx-auto">
        <StorySection 
          tag="O Problema"
          title="Agenda vazia e"
          subtitle="caos administrativo"
          description="Você é um mestre com a tesoura, mas está perdendo dinheiro porque sua gestão ainda está no século passado. Papel, WhatsApp e esquecimentos estão matando seu lucro."
          image="https://images.unsplash.com/photo-1585747860715-2ba37e788b70?auto=format&fit=crop&q=80&w=800"
          points={["Falta de controle financeiro", "Clientes que esquecem o horário", "Telefone tocando toda hora"]}
        />

        <StorySection 
          tag="A Solução"
          title="Tecnologia de elite"
          subtitle="para barbeiros feras"
          reverse
          description="Transforme sua barbearia em uma máquina de vendas. Com o OppsEvo, seu cliente agenda sozinho em 30 segundos, enquanto você foca no que realmente importa: o corte."
          image="https://images.unsplash.com/photo-1599351431202-1e0f0137899a?auto=format&fit=crop&q=80&w=800"
          points={["Agendamento 24h automático", "Lembretes via WhatsApp", "Comandas integradas"]}
        />

        <StorySection 
          tag="O Resultado"
          title="Faturamento alto"
          subtitle="e agenda lotada"
          description="Aumente seu faturamento em até 40% apenas reduzindo no-shows e organizando seu fluxo. Tenha o controle total do seu negócio na palma da sua mão."
          image="https://images.unsplash.com/photo-1532710093739-9470acff878f?auto=format&fit=crop&q=80&w=800"
          points={["Relatórios de lucro real", "Fidelização agressiva", "Crescimento acelerado"]}
        />
      </div>
    </section>
  );
};

export default HowItWorksSection;
