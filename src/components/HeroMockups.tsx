import { motion } from "framer-motion";

const DashboardMockup = () => (
  <div className="relative bg-background rounded-xl border border-border/60 shadow-2xl overflow-hidden">
    {/* Browser bar */}
    <div className="flex items-center gap-1.5 sm:gap-2 px-2.5 sm:px-4 py-2 sm:py-2.5 bg-card border-b border-border/40">
      <div className="flex gap-1 sm:gap-1.5">
        <div className="w-2 h-2 sm:w-2.5 sm:h-2.5 rounded-full bg-destructive/70" />
        <div className="w-2 h-2 sm:w-2.5 sm:h-2.5 rounded-full bg-yellow-500/70" />
        <div className="w-2 h-2 sm:w-2.5 sm:h-2.5 rounded-full bg-green-500/70" />
      </div>
      <div className="flex-1 mx-4 sm:mx-8">
        <div className="bg-secondary rounded-md px-2 sm:px-3 py-0.5 sm:py-1 text-[8px] sm:text-[10px] text-muted-foreground text-center truncate">
          oppsevo.com/admin/dashboard
        </div>
      </div>
    </div>

    <div className="flex">
      {/* Sidebar - hidden on mobile */}
      <div className="w-28 lg:w-36 bg-sidebar border-r border-border/40 p-2 lg:p-3 hidden md:block">
        <p className="text-[9px] lg:text-[10px] font-extrabold text-primary mb-3 lg:mb-4">OppsEvo</p>
        <div className="space-y-1 lg:space-y-1.5">
          {["Dashboard", "Agendamentos", "Financeiro", "Profissionais", "Clientes", "Serviços", "Produtos", "Comandas"].map((item, i) => (
            <div
              key={item}
              className={`text-[8px] lg:text-[9px] px-1.5 lg:px-2 py-1 lg:py-1.5 rounded-md ${
                i === 0 ? "bg-primary/15 text-primary font-semibold" : "text-muted-foreground"
              }`}
            >
              {item}
            </div>
          ))}
        </div>
      </div>

      {/* Main content */}
      <div className="flex-1 p-2.5 sm:p-3 md:p-4 space-y-2 sm:space-y-3 min-h-[180px] sm:min-h-[220px] md:min-h-[280px]">
        <div>
          <p className="text-[10px] sm:text-xs font-bold text-foreground">Dashboard</p>
          <p className="text-[7px] sm:text-[8px] text-muted-foreground">Visão geral do seu negócio</p>
        </div>

        {/* Stat cards */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-1 sm:gap-1.5">
          {[
            { label: "Agend. Hoje", value: "12", color: "text-primary" },
            { label: "Clientes", value: "248", color: "text-green-500" },
            { label: "Profissionais", value: "5", color: "text-purple-500" },
            { label: "Serviços", value: "14", color: "text-amber-500" },
          ].map((card) => (
            <div key={card.label} className="bg-card rounded-lg border border-border/40 p-1 sm:p-1.5">
              <p className="text-[5px] sm:text-[6px] text-muted-foreground truncate">{card.label}</p>
              <p className={`text-[10px] sm:text-[11px] font-bold ${card.color}`}>{card.value}</p>
            </div>
          ))}
        </div>

        {/* Charts row */}
        <div className="grid grid-cols-3 gap-1.5 sm:gap-2">
          {/* Bar chart */}
          <div className="col-span-2 bg-card rounded-lg border border-border/40 p-1.5 sm:p-2">
            <p className="text-[7px] sm:text-[8px] font-semibold text-foreground mb-1.5 sm:mb-2">Faturamento Mensal</p>
            <div className="flex items-end gap-0.5 sm:gap-1 h-10 sm:h-16">
              {[35, 45, 55, 40, 70, 85].map((h, i) => (
                <div key={i} className="flex-1 flex flex-col items-center gap-0.5">
                  <div
                    className="w-full rounded-t bg-primary/80"
                    style={{ height: `${h}%` }}
                  />
                  <span className="text-[4px] sm:text-[5px] text-muted-foreground">
                    {["Set", "Out", "Nov", "Dez", "Jan", "Fev"][i]}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Pie chart */}
          <div className="bg-card rounded-lg border border-border/40 p-1.5 sm:p-2 flex flex-col items-center justify-center">
            <p className="text-[7px] sm:text-[8px] font-semibold text-foreground mb-1">Serviços</p>
            <div className="relative w-8 h-8 sm:w-12 sm:h-12">
              <svg viewBox="0 0 36 36" className="w-full h-full -rotate-90">
                <circle cx="18" cy="18" r="12" fill="none" stroke="hsl(var(--muted))" strokeWidth="6" />
                <circle cx="18" cy="18" r="12" fill="none" stroke="hsl(var(--primary))" strokeWidth="6" strokeDasharray="45 75.4" />
                <circle cx="18" cy="18" r="12" fill="none" stroke="#f59e0b" strokeWidth="6" strokeDasharray="20 75.4" strokeDashoffset="-45" />
                <circle cx="18" cy="18" r="12" fill="none" stroke="#10b981" strokeWidth="6" strokeDasharray="10.4 75.4" strokeDashoffset="-65" />
              </svg>
            </div>
            <div className="flex gap-1.5 sm:gap-2 mt-1">
              <span className="flex items-center gap-0.5 text-[4px] sm:text-[5px] text-muted-foreground">
                <span className="w-1 h-1 sm:w-1.5 sm:h-1.5 rounded-full bg-primary inline-block" />Corte
              </span>
              <span className="flex items-center gap-0.5 text-[4px] sm:text-[5px] text-muted-foreground">
                <span className="w-1 h-1 sm:w-1.5 sm:h-1.5 rounded-full bg-amber-500 inline-block" />Barba
              </span>
            </div>
          </div>
        </div>

        {/* Table - hidden on very small screens */}
        <div className="bg-card rounded-lg border border-border/40 p-1.5 sm:p-2 hidden sm:block">
          <p className="text-[7px] sm:text-[8px] font-semibold text-foreground mb-1">Agendamentos Recentes</p>
          <div className="space-y-0.5 sm:space-y-1">
            {[
              { name: "João Silva", service: "Corte + Barba", time: "09:00", status: "Confirmado" },
              { name: "Pedro Santos", service: "Barba", time: "10:30", status: "Pendente" },
              { name: "Lucas Lima", service: "Corte Degradê", time: "11:00", status: "Confirmado" },
            ].map((row, i) => (
              <div key={i} className="flex items-center justify-between text-[6px] sm:text-[7px] py-0.5 border-t border-border/20 first:border-0">
                <span className="text-foreground font-medium w-1/4 truncate">{row.name}</span>
                <span className="text-muted-foreground w-1/4 truncate hidden xs:inline">{row.service}</span>
                <span className="text-muted-foreground w-1/6">{row.time}</span>
                <span className={`text-[5px] sm:text-[6px] px-1 py-0.5 rounded-full ${
                  row.status === "Confirmado" ? "bg-green-500/10 text-green-500" : "bg-amber-500/10 text-amber-500"
                }`}>{row.status}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  </div>
);

const PhoneMockup = () => (
  <div className="absolute -right-1 sm:right-2 md:right-4 -bottom-2 sm:bottom-2 md:bottom-4 w-24 sm:w-32 md:w-40 lg:w-44">
    <div className="bg-background rounded-2xl border-2 border-border/50 shadow-2xl overflow-hidden">
      {/* Phone status bar */}
      <div className="flex items-center justify-between px-2 sm:px-3 py-0.5 sm:py-1 bg-card">
        <span className="text-[4px] sm:text-[5px] text-muted-foreground">9:41</span>
        <div className="flex gap-0.5">
          <div className="w-1.5 sm:w-2 h-1 sm:h-1.5 rounded-[1px] bg-muted-foreground/50" />
          <div className="w-0.5 sm:w-1 h-1 sm:h-1.5 rounded-[1px] bg-muted-foreground/30" />
        </div>
      </div>

      {/* Phone header */}
      <div className="px-2 sm:px-3 py-1 sm:py-2 border-b border-border/30">
        <div className="flex items-center gap-1">
          <span className="text-[5px] sm:text-[6px] text-muted-foreground">←</span>
          <span className="text-[7px] sm:text-[8px] font-extrabold text-primary">OppsEvo</span>
        </div>
      </div>

      {/* Phone content */}
      <div className="px-2 sm:px-3 py-2 sm:py-3 space-y-1.5 sm:space-y-2.5">
        <div>
          <p className="text-[8px] sm:text-[10px] font-extrabold text-foreground leading-tight">
            Agendar <span className="text-primary">Horário</span>
          </p>
        </div>

        {/* Step indicators */}
        <div className="flex gap-0.5">
          {["Serviço", "Prof.", "Data", "Dados", "OK"].map((s, i) => (
            <div key={s} className="flex-1 flex flex-col items-center gap-0.5">
              <div className={`h-0.5 w-full rounded-full ${i <= 1 ? "bg-primary" : "bg-muted"}`} />
              <span className="text-[3px] sm:text-[4px] text-muted-foreground">{s}</span>
            </div>
          ))}
        </div>

        {/* Selected service card */}
        <div className="bg-card rounded-md sm:rounded-lg border border-primary/30 p-1.5 sm:p-2 space-y-0.5 sm:space-y-1">
          <div className="flex items-center justify-between">
            <p className="text-[6px] sm:text-[7px] font-bold text-foreground">Corte Degradê</p>
            <span className="text-[5px] sm:text-[6px] text-primary font-bold">R$ 35</span>
          </div>
          <p className="text-[4px] sm:text-[5px] text-muted-foreground">45 min • Todos</p>
        </div>

        {/* Barber selection */}
        <div className="space-y-0.5 sm:space-y-1">
          <p className="text-[6px] sm:text-[7px] font-bold text-foreground">Escolha o Profissional</p>
          {["Carlos Silva", "André Souza"].map((name, i) => (
            <div key={name} className={`flex items-center gap-1 sm:gap-1.5 p-1 sm:p-1.5 rounded-md border ${
              i === 0 ? "border-primary/40 bg-primary/5" : "border-border/30"
            }`}>
              <div className="w-3 h-3 sm:w-4 sm:h-4 rounded-full bg-primary/20 flex items-center justify-center">
                <span className="text-[3px] sm:text-[4px] font-bold text-primary">{name[0]}</span>
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-[5px] sm:text-[6px] font-semibold text-foreground truncate">{name}</p>
                <p className="text-[3px] sm:text-[4px] text-muted-foreground">Disponível hoje</p>
              </div>
              {i === 0 && <div className="w-1.5 h-1.5 sm:w-2 sm:h-2 rounded-full bg-primary flex-shrink-0" />}
            </div>
          ))}
        </div>

        {/* Continue button */}
        <div className="flex gap-0.5 sm:gap-1 pt-0.5 sm:pt-1">
          <div className="flex-1 h-4 sm:h-5 rounded-md border border-border/40 flex items-center justify-center">
            <span className="text-[5px] sm:text-[6px] text-muted-foreground">← Voltar</span>
          </div>
          <div className="flex-1 h-4 sm:h-5 rounded-md bg-primary flex items-center justify-center">
            <span className="text-[5px] sm:text-[6px] text-primary-foreground font-semibold">Continuar →</span>
          </div>
        </div>
      </div>
    </div>
  </div>
);

const HeroMockups = () => {
  return (
    <div className="relative w-full max-w-3xl mx-auto">
      {/* Glow effect */}
      <div className="absolute inset-0 bg-primary/10 rounded-3xl blur-3xl" />

      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6, delay: 0.3 }}
      >
        <DashboardMockup />
      </motion.div>

      <motion.div
        initial={{ opacity: 0, x: 30 }}
        animate={{ opacity: 1, x: 0 }}
        transition={{ duration: 0.6, delay: 0.6 }}
        className="hidden sm:block"
      >
        <PhoneMockup />
      </motion.div>
    </div>
  );
};

export default HeroMockups;
