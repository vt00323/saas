import { motion } from "framer-motion";
import {
  CalendarDays,
  DollarSign,
  Users,
  Bell,
  ShoppingBag,
  ClipboardList,
  Image,
  BarChart3,
  CreditCard,
  ArrowUpRight,
} from "lucide-react";

const featuresData = [
  {
    icon: CalendarDays,
    title: "Agendamento Online 24h",
    description: "Seus clientes agendam pelo celular ou computador, escolhendo serviço, profissional, data e horário — sem ligações.",
    size: "large",
    image: "https://images.unsplash.com/photo-1503951914875-452162b0f3f1?auto=format&fit=crop&q=80&w=800",
  },
  {
    icon: Bell,
    title: "WhatsApp Automático",
    description: "Lembretes que reduzem 80% das faltas.",
    size: "small",
  },
  {
    icon: DollarSign,
    title: "Financeiro Blindado",
    description: "Controle total de entradas e saídas.",
    size: "small",
  },
  {
    icon: Users,
    title: "Equipe sob controle",
    description: "Gestão de comissões e horários.",
    size: "medium",
  },
  {
    icon: CreditCard,
    title: "Pagamentos via PIX",
    description: "Receba antecipado e garanta o corte.",
    size: "medium",
  },
];

const FeaturesSection = () => {
  const Icon0 = featuresData[0].icon;
  const Icon1 = featuresData[1].icon;
  const Icon2 = featuresData[2].icon;
  const Icon3 = featuresData[3].icon;
  const Icon4 = featuresData[4].icon;

  return (
    <section id="recursos" className="py-24 px-4 bg-[#0a0a0a] overflow-hidden">
      <div className="max-w-7xl mx-auto">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between mb-16 gap-8">
          <div className="max-w-2xl">
            <motion.div
              initial={{ opacity: 0, x: -20 }}
              whileInView={{ opacity: 1, x: 0 }}
              viewport={{ once: true }}
              className="flex items-center gap-2 mb-4"
            >
              <div className="h-[1px] w-8 bg-primary"></div>
              <span className="text-primary font-bold uppercase tracking-widest text-xs">
                O Arsenal do Barbeiro Moderno
              </span>
            </motion.div>
            <motion.h2
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              className="text-4xl sm:text-5xl md:text-6xl font-[900] text-white tracking-tighter leading-[0.95]"
            >
              Tudo que você precisa para <br />
              <span className="text-gradient-gold">dominar o mercado</span>
            </motion.h2>
          </div>
          <motion.p
            initial={{ opacity: 0 }}
            whileInView={{ opacity: 1 }}
            viewport={{ once: true }}
            className="text-zinc-500 max-w-sm text-lg"
          >
            Esqueça sistemas genéricos. Criamos ferramentas específicas para o workflow de uma barbearia de alto padrão.
          </motion.p>
        </div>

        {/* Irregular Grid */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-6">
          {/* Main Large Feature */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            className="md:col-span-8 group relative overflow-hidden rounded-3xl bg-zinc-900 border border-white/5"
          >
            <div className="absolute inset-0 bg-gradient-to-t from-black via-black/20 to-transparent z-10"></div>
            <img 
              src={featuresData[0].image} 
              alt="Feature" 
              className="absolute inset-0 w-full h-full object-cover opacity-40 group-hover:scale-110 transition-transform duration-700"
            />
            <div className="relative z-20 p-8 h-full flex flex-col justify-end min-h-[400px]">
              <div className="w-14 h-14 rounded-2xl bg-primary flex items-center justify-center mb-6 shadow-[0_0_30px_rgba(212,175,55,0.3)]">
                <Icon0 className="text-black" size={28} />
              </div>
              <h3 className="text-3xl font-black text-white mb-4 uppercase italic tracking-tighter">{featuresData[0].title}</h3>
              <p className="text-zinc-300 text-lg max-w-md">{featuresData[0].description}</p>
              <div className="mt-8 flex items-center gap-2 text-primary font-bold uppercase text-sm tracking-widest opacity-0 group-hover:opacity-100 transition-opacity">
                Ver detalhes <ArrowUpRight size={16} />
              </div>
            </div>
          </motion.div>

          {/* Secondary Features */}
          <div className="md:col-span-4 flex flex-col gap-6">
            <motion.div
              initial={{ opacity: 0, x: 20 }}
              whileInView={{ opacity: 1, x: 0 }}
              viewport={{ once: true }}
              className="flex-1 bg-zinc-900 rounded-3xl border border-white/5 p-8 hover:border-primary/30 transition-colors"
            >
              <div className="w-12 h-12 rounded-xl bg-zinc-800 flex items-center justify-center mb-6">
                <Icon1 className="text-primary" size={24} />
              </div>
              <h3 className="text-xl font-bold text-white mb-3 uppercase tracking-tighter">{featuresData[1].title}</h3>
              <p className="text-zinc-400 text-sm">{featuresData[1].description}</p>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, x: 20 }}
              whileInView={{ opacity: 1, x: 0 }}
              viewport={{ once: true }}
              transition={{ delay: 0.1 }}
              className="flex-1 bg-primary rounded-3xl p-8 hover:bg-amber-600 transition-colors cursor-pointer group"
            >
              <div className="w-12 h-12 rounded-xl bg-black/10 flex items-center justify-center mb-6">
                <Icon2 className="text-black" size={24} />
              </div>
              <h3 className="text-xl font-black text-black mb-3 uppercase tracking-tighter">{featuresData[2].title}</h3>
              <p className="text-black/70 text-sm font-medium">{featuresData[2].description}</p>
              <div className="mt-6 flex justify-end">
                <ArrowUpRight className="text-black group-hover:translate-x-1 group-hover:-translate-y-1 transition-transform" />
              </div>
            </motion.div>
          </div>

          {/* Bottom Row */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            className="md:col-span-6 bg-zinc-900 rounded-3xl border border-white/5 p-8 flex items-start gap-6 hover:border-primary/30 transition-colors"
          >
            <div className="w-16 h-16 shrink-0 rounded-2xl bg-zinc-800 flex items-center justify-center">
              <Icon3 className="text-primary" size={32} />
            </div>
            <div>
              <h3 className="text-2xl font-black text-white mb-3 uppercase italic tracking-tighter">{featuresData[3].title}</h3>
              <p className="text-zinc-400">{featuresData[3].description}</p>
            </div>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ delay: 0.1 }}
            className="md:col-span-6 bg-zinc-900 rounded-3xl border border-white/5 p-8 flex items-start gap-6 hover:border-primary/30 transition-colors"
          >
            <div className="w-16 h-16 shrink-0 rounded-2xl bg-zinc-800 flex items-center justify-center">
              <Icon4 className="text-primary" size={32} />
            </div>
            <div>
              <h3 className="text-2xl font-black text-white mb-3 uppercase italic tracking-tighter">{featuresData[4].title}</h3>
              <p className="text-zinc-400">{featuresData[4].description}</p>
            </div>
          </motion.div>
        </div>
      </div>
    </section>
  );
};

export default FeaturesSection;
