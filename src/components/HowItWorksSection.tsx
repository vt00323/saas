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
    <section id="como-funciona" className="py-12 sm:py-16 md:py-20 px-4 sm:px-6">
      <div className="max-w-7xl mx-auto">
        <div className="text-center mb-10 sm:mb-12 md:mb-16">
          <motion.span
            initial={{ opacity: 0, scale: 0.8 }}
            whileInView={{ opacity: 1, scale: 1 }}
            viewport={{ once: true }}
            transition={{ type: "spring", stiffness: 300 }}
            className="inline-block px-4 py-1.5 text-[10px] sm:text-xs font-semibold rounded-full bg-primary/10 text-primary border border-primary/20 mb-4 tracking-wide"
          >
            Simples e Rápido
          </motion.span>
          <motion.h2
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ type: "spring", stiffness: 120 }}
            className="text-2xl sm:text-3xl md:text-4xl font-extrabold mb-4"
          >
            Como o <span className="text-gradient-gold">OppsEvo</span> Funciona
          </motion.h2>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-5 sm:gap-8 mb-10 sm:mb-12 md:mb-16">
          {steps.map((s, i) => (
            <motion.div
              key={i}
              initial={{ opacity: 0, y: 30 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: i * 0.12, type: "spring", stiffness: 200, damping: 20 }}
              whileHover={{
                y: -8,
                scale: 1.04,
                transition: { type: "spring", stiffness: 400, damping: 15 },
              }}
              whileTap={{ scale: 0.97 }}
              className="relative text-center bg-card border border-border/50 rounded-2xl p-4 sm:p-6 hover:border-primary/40 hover:shadow-[0_16px_48px_-12px_hsl(var(--primary)/0.15)] transition-all duration-300 cursor-pointer group"
            >
              <div className="flex items-center justify-center mb-3 sm:mb-4">
                <motion.span
                  className="text-xs sm:text-sm font-bold text-primary bg-primary/10 w-7 h-7 sm:w-8 sm:h-8 rounded-lg flex items-center justify-center group-hover:bg-primary group-hover:text-primary-foreground transition-colors duration-300"
                  whileHover={{ rotate: 360, transition: { duration: 0.6 } }}
                >
                  {s.number}
                </motion.span>
              </div>
              <motion.div
                className="w-10 h-10 sm:w-12 sm:h-12 rounded-xl sm:rounded-2xl bg-primary/10 flex items-center justify-center mx-auto mb-2 sm:mb-3 group-hover:bg-primary/20 transition-colors duration-300"
                whileHover={{ scale: 1.15, transition: { type: "spring", stiffness: 400 } }}
              >
                <s.icon className="text-primary" size={18} />
              </motion.div>
              <h3 className="text-xs sm:text-sm md:text-base font-bold mb-1 sm:mb-1.5 group-hover:text-primary transition-colors duration-300">{s.title}</h3>
              <p className="text-[10px] sm:text-xs md:text-sm text-muted-foreground leading-relaxed">{s.description}</p>
            </motion.div>
          ))}
        </div>

        <motion.div
          initial={{ opacity: 0, y: 30, scale: 0.95 }}
          whileInView={{ opacity: 1, y: 0, scale: 1 }}
          viewport={{ once: true }}
          transition={{ type: "spring", stiffness: 100, damping: 20 }}
          whileHover={{ scale: 1.01, transition: { type: "spring", stiffness: 300 } }}
        >
          <ScreenMockupAgenda />
        </motion.div>
      </div>
    </section>
  );
};

export default HowItWorksSection;
