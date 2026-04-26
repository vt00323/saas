import { motion } from "framer-motion";
import { UserPlus, CalendarCheck, BarChart3, Zap } from "lucide-react";

const steps = [
  {
    number: "01",
    icon: UserPlus,
    title: "Crie Sua Conta",
    description: "Cadastre sua barbearia em minutos. Configure profissionais, serviços e horários.",
  },
  {
    number: "02",
    icon: CalendarCheck,
    title: "Clientes Agendam Online",
    description: "Compartilhe o link. Seus clientes escolhem serviço, profissional e horário.",
  },
  {
    number: "03",
    icon: Zap,
    title: "Lembretes Automáticos",
    description: "Notificações via WhatsApp antes do horário, reduzindo faltas.",
  },
  {
    number: "04",
    icon: BarChart3,
    title: "Gerencie em Um Painel",
    description: "Agendamentos, faturamento, comandas e equipe em tempo real.",
  },
];

const ScreenMockupAgenda = () => (
  <div className="relative bg-background rounded-xl border border-border/60 shadow-2xl overflow-hidden max-w-2xl mx-auto">
    {/* Browser bar */}
    <div className="flex items-center gap-1.5 sm:gap-2 px-2.5 sm:px-4 py-1.5 sm:py-2 bg-card border-b border-border/40">
      <div className="flex gap-1 sm:gap-1.5">
        <div className="w-2 h-2 sm:w-2.5 sm:h-2.5 rounded-full bg-destructive/70" />
        <div className="w-2 h-2 sm:w-2.5 sm:h-2.5 rounded-full bg-yellow-500/70" />
        <div className="w-2 h-2 sm:w-2.5 sm:h-2.5 rounded-full bg-green-500/70" />
      </div>
      <div className="flex-1 mx-3 sm:mx-6">
        <div className="bg-secondary rounded-md px-2 sm:px-3 py-0.5 sm:py-1 text-[8px] sm:text-[10px] text-muted-foreground text-center truncate">
          oppsevo.com/admin/agendamentos
        </div>
      </div>
    </div>

    <div className="flex">
      {/* Sidebar mini - hidden on mobile */}
      <div className="w-24 lg:w-28 bg-sidebar border-r border-border/40 p-2 lg:p-2.5 hidden md:block">
        <p className="text-[8px] lg:text-[9px] font-extrabold text-primary mb-2 lg:mb-3">OppsEvo</p>
        {["Dashboard", "Agendamentos", "Financeiro", "Profissionais", "Comandas"].map((item, i) => (
          <div key={item} className={`text-[7px] lg:text-[8px] px-1.5 lg:px-2 py-1 lg:py-1.5 rounded-md mb-0.5 ${
            i === 1 ? "bg-primary/15 text-primary font-semibold" : "text-muted-foreground"
          }`}>{item}</div>
        ))}
      </div>

      {/* Agenda content */}
      <div className="flex-1 p-2.5 sm:p-3 md:p-4 min-h-[160px] sm:min-h-[200px] md:min-h-[240px]">
        <div className="flex items-center justify-between mb-2 sm:mb-3">
          <div>
            <p className="text-[9px] sm:text-[10px] font-bold text-foreground">Agenda do Dia</p>
            <p className="text-[6px] sm:text-[7px] text-muted-foreground">Segunda, 30 de Março</p>
          </div>
          <div className="flex gap-1">
            <div className="px-1.5 sm:px-2 py-0.5 rounded bg-primary/10 text-primary text-[6px] sm:text-[7px] font-semibold">Hoje</div>
            <div className="px-1.5 sm:px-2 py-0.5 rounded bg-secondary text-muted-foreground text-[6px] sm:text-[7px] hidden sm:block">Semana</div>
          </div>
        </div>

        {/* Time slots */}
        <div className="space-y-1 sm:space-y-1.5">
          {[
            { time: "09:00", client: "João Silva", service: "Corte + Barba", barber: "Carlos", status: "confirmed" },
            { time: "09:45", client: "Pedro Santos", service: "Barba", barber: "André", status: "confirmed" },
            { time: "10:30", client: "Lucas Lima", service: "Corte Degradê", barber: "Carlos", status: "pending" },
            { time: "11:15", client: "Rafael Costa", service: "Corte Social", barber: "André", status: "confirmed" },
          ].map((slot, i) => (
            <div key={i} className="flex items-center gap-1.5 sm:gap-2 p-1 sm:p-1.5 bg-card rounded-lg border border-border/30">
              <span className="text-[7px] sm:text-[8px] font-mono text-primary font-bold w-6 sm:w-8 flex-shrink-0">{slot.time}</span>
              <div className="flex-1 min-w-0">
                <p className="text-[7px] sm:text-[8px] font-semibold text-foreground truncate">{slot.client}</p>
                <p className="text-[5px] sm:text-[6px] text-muted-foreground truncate">{slot.service} • {slot.barber}</p>
              </div>
              <span className={`text-[4px] sm:text-[5px] px-1 sm:px-1.5 py-0.5 rounded-full font-medium flex-shrink-0 ${
                slot.status === "confirmed"
                  ? "bg-green-500/10 text-green-500"
                  : "bg-amber-500/10 text-amber-500"
              }`}>
                {slot.status === "confirmed" ? "Confirmado" : "Pendente"}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  </div>
);

const HowItWorksSection = () => {
  return (
    <section id="como-funciona" className="py-24 md:py-32 px-6 bg-background relative overflow-hidden">
      {/* Dynamic Background Pattern */}
      <div className="absolute inset-0 opacity-[0.03] pointer-events-none" style={{ backgroundImage: 'radial-gradient(circle at 2px 2px, currentColor 1px, transparent 0)', backgroundSize: '40px 40px' }} />

      <div className="max-w-7xl mx-auto relative z-10">
        <div className="text-center max-w-3xl mx-auto mb-24">
          <motion.div
            initial={{ opacity: 0, scale: 0.8 }}
            whileInView={{ opacity: 1, scale: 1 }}
            viewport={{ once: true }}
            className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-primary/10 text-primary border border-primary/20 mb-6"
          >
            <span className="text-[10px] font-black uppercase tracking-widest">Fluxo Inteligente</span>
          </motion.div>
          <motion.h2
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            className="text-4xl md:text-5xl lg:text-6xl font-black mb-8 tracking-tight"
          >
            Sua barbearia no <span className="text-gradient-gold">próximo nível</span> em 4 passos
          </motion.h2>
          <motion.p
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ delay: 0.1 }}
            className="text-lg md:text-xl text-muted-foreground leading-relaxed"
          >
            Simplificamos a complexidade técnica para que você foque na experiência do cliente. Veja como é fácil começar.
          </motion.p>
        </div>

        <div className="relative mb-24">
          {/* Connecting Line (Desktop) */}
          <div className="absolute top-1/2 left-0 w-full h-0.5 bg-gradient-to-r from-transparent via-border to-transparent -translate-y-1/2 hidden lg:block" />
          
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-12 lg:gap-8">
            {steps.map((s, i) => (
              <motion.div
                key={i}
                initial={{ opacity: 0, y: 40 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: i * 0.15, duration: 0.7, ease: [0.16, 1, 0.3, 1] }}
                className="relative flex flex-col items-center text-center group"
              >
                <div className="relative mb-10">
                  <motion.div
                    whileHover={{ scale: 1.1, rotate: 5 }}
                    className="w-24 h-24 rounded-[2rem] bg-secondary flex items-center justify-center text-primary relative z-10 border border-border/50 group-hover:border-primary/50 group-hover:bg-primary/5 transition-all duration-500 shadow-xl"
                  >
                    <s.icon size={40} strokeWidth={1.5} />
                  </motion.div>
                  <div className="absolute -top-4 -right-4 w-12 h-12 rounded-full bg-primary text-primary-foreground flex items-center justify-center text-xl font-black shadow-lg z-20 group-hover:scale-110 transition-transform duration-500">
                    {s.number}
                  </div>
                  {/* Glowing background on hover */}
                  <div className="absolute inset-0 bg-primary/20 blur-3xl rounded-full opacity-0 group-hover:opacity-100 transition-opacity duration-500 -z-10" />
                </div>
                
                <h3 className="text-2xl font-black mb-4 group-hover:text-primary transition-colors">{s.title}</h3>
                <p className="text-muted-foreground leading-relaxed font-medium px-4">
                  {s.description}
                </p>
              </motion.div>
            ))}
          </div>
        </div>

        <motion.div
          initial={{ opacity: 0, y: 60 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 1, ease: [0.16, 1, 0.3, 1] }}
          className="relative max-w-5xl mx-auto"
        >
          {/* Floating UI Elements Decor */}
          <div className="absolute -top-12 -left-12 w-32 h-32 bg-primary/10 rounded-full blur-3xl animate-bounce" style={{ animationDuration: '4s' }} />
          <div className="absolute -bottom-12 -right-12 w-48 h-48 bg-primary/5 rounded-full blur-3xl animate-pulse" />
          
          <div className="relative z-10 rounded-[2.5rem] border border-border shadow-[0_40px_100px_-20px_rgba(0,0,0,0.4)] overflow-hidden bg-card/50 backdrop-blur-sm">
            <ScreenMockupAgenda />
          </div>
        </motion.div>
      </div>
    </section>
  );
};

export default HowItWorksSection;
