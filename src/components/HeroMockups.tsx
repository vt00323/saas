const statCards = [
  { label: "Agend. hoje", value: "12" },
  { label: "Clientes", value: "248" },
  { label: "Profissionais", value: "5" },
  { label: "Serviços", value: "14" },
];

const appointments = [
  { name: "João Silva", service: "Corte + Barba", time: "09:00", ok: true },
  { name: "Pedro Santos", service: "Barba", time: "10:30", ok: false },
  { name: "Lucas Lima", service: "Corte Degradê", time: "11:00", ok: true },
];

const HeroMockups = () => (
  <div className="space-y-3 p-3 sm:p-4">
    <div className="flex items-center justify-between">
      <div>
        <p className="text-sm font-semibold">Dashboard</p>
        <p className="text-[11px] text-muted-foreground">Visão geral do negócio</p>
      </div>
      <span className="font-mono text-[10px] text-primary border border-primary/30 rounded-sm px-2 py-0.5">TEMPO REAL</span>
    </div>

    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
      {statCards.map((c) => (
        <div key={c.label} className="border border-border/60 rounded-sm p-2.5">
          <p className="font-mono text-[9px] uppercase tracking-wider text-muted-foreground">{c.label}</p>
          <p className="text-xl font-semibold">{c.value}</p>
        </div>
      ))}
    </div>

    <div className="grid grid-cols-3 gap-2">
      <div className="col-span-2 border border-border/60 rounded-sm p-3">
        <p className="font-mono text-[10px] uppercase text-muted-foreground mb-2">Faturamento mensal</p>
        <div className="flex items-end gap-1 h-16">
          {[35, 45, 55, 40, 70, 85].map((h, i) => (
            <div key={i} className="flex-1 bg-primary/70 rounded-sm" style={{ height: `${h}%` }} />
          ))}
        </div>
      </div>
      <div className="border border-border/60 rounded-sm p-3 flex flex-col justify-center">
        <p className="font-mono text-[10px] uppercase text-muted-foreground mb-2">Serviços</p>
        <p className="text-xl font-semibold">Corte</p>
        <p className="text-[11px] text-muted-foreground">62% do total</p>
      </div>
    </div>

    <div className="border border-border/60 rounded-sm p-3">
      <p className="font-mono text-[10px] uppercase text-muted-foreground mb-2">Agendamentos recentes</p>
      <div className="divide-y divide-border/40">
        {appointments.map((r) => (
          <div key={r.name} className="flex items-center gap-3 py-1.5 text-xs">
            <span className="font-medium flex-1 truncate">{r.name}</span>
            <span className="text-muted-foreground hidden sm:inline flex-1 truncate">{r.service}</span>
            <span className="font-mono text-muted-foreground">{r.time}</span>
            <span className={`font-mono text-[9px] px-1.5 py-0.5 rounded-sm border ${r.ok ? "border-green-500/30 text-green-500" : "border-amber-500/30 text-amber-500"}`}>
              {r.ok ? "OK" : "PEND"}
            </span>
          </div>
        ))}
      </div>
    </div>
  </div>
);

export default HeroMockups;
