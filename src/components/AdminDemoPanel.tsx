import { useEffect, useRef, useState } from "react";
import { CalendarDays, Home, TrendingUp, CreditCard, Bell, Scissors, Users, UserCheck, ChevronLeft, ChevronRight, Clock, BarChart3, Search, Zap } from "lucide-react";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from "recharts";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

// Deliberately isolated from tenant hooks: public demonstrations never fetch or change customer data.
type DemoView = "dashboard" | "agenda" | "financeiro" | "comandas";
interface AdminDemoPanelProps { compact?: boolean; initialView?: DemoView }
const navigation = [
  { key: "dashboard", label: "Dashboard", icon: Home },
  { key: "agenda", label: "Agenda", icon: CalendarDays },
  { key: "financeiro", label: "Financeiro", icon: TrendingUp },
  { key: "comandas", label: "Comandas", icon: CreditCard },
] as const;
const appointments = [
  { name: "João Silva", service: "Corte + Barba", barber: "Carlos", time: "09:00", status: "Confirmado", day: 0 },
  { name: "Pedro Santos", service: "Barba", barber: "André", time: "10:30", status: "Pendente", day: 0 },
  { name: "Lucas Lima", service: "Corte Degradê", barber: "Carlos", time: "11:00", status: "Confirmado", day: 0 },
  { name: "Rafael Costa", service: "Corte Social", barber: "André", time: "14:00", status: "Confirmado", day: 1 },
  { name: "Marcos Alves", service: "Barba", barber: "Carlos", time: "15:00", status: "Finalizado", day: -1 },
];
const stats = [
  { label: "Agendamentos Hoje", value: "12", icon: CalendarDays },
  { label: "Clientes Ativos", value: "248", icon: UserCheck },
  { label: "Barbeiros", value: "5", icon: Users },
  { label: "Serviços", value: "14", icon: Scissors },
];
const monthly = [
  { name: "Jul", total: 11200 }, { name: "Ago", total: 13200 }, { name: "Set", total: 12800 },
  { name: "Out", total: 15500 }, { name: "Nov", total: 16400 }, { name: "Dez", total: 18420 },
];
const weekly = ["Seg", "Ter", "Qua", "Qui", "Sex", "Sáb", "Dom"].map((name, i) => ({ name, total: [8, 12, 9, 15, 18, 22, 5][i] }));
const panel = "rounded-xl border border-border bg-card";

function DemoChart({ finance = false, compact = false }: { finance?: boolean; compact?: boolean }) {
  return <div className={cn(panel, "p-4 min-w-0")}>
    <h3 className="flex items-center gap-2 text-sm font-semibold mb-4"><BarChart3 size={17} className="text-primary" />{finance ? "Faturamento Mensal" : "Agendamentos da Semana"}</h3>
    <div className={compact ? "h-32" : "h-56"}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={finance ? monthly : weekly} margin={{ left: -25, right: 5, top: 5 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" vertical={false} />
          <XAxis dataKey="name" tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 10 }} axisLine={false} tickLine={false} />
          <YAxis tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 10 }} axisLine={false} tickLine={false} />
          <Tooltip cursor={{ fill: "hsl(var(--primary) / 0.08)" }} contentStyle={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: 8, color: "hsl(var(--foreground))" }} formatter={(value: number) => [finance ? `R$ ${value.toLocaleString("pt-BR")}` : value, finance ? "Faturamento" : "Agendamentos"]} />
          <Bar isAnimationActive={false} dataKey="total" fill="hsl(var(--primary))" radius={[4, 4, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  </div>;
}

function DemoAgenda({ compact = false }: { compact?: boolean }) {
  const [day, setDay] = useState(0);
  const [week, setWeek] = useState(0);
  const [professional, setProfessional] = useState("Todos");
  const [selected, setSelected] = useState<string | null>(null);
  const [tab, setTab] = useState("hoje");
  const rows = appointments.filter(a =>
    (professional === "Todos" || a.barber === professional) &&
    (tab === "todos" || (tab === "encerrados" ? a.status === "Finalizado" : tab === "futuros" ? a.day > day : a.day === day))
  );
  return <div className={cn(panel, "min-w-0")}>
    <div className="p-4 space-y-3">
      <h3 className="flex items-center gap-2 font-bold text-primary"><CalendarDays size={18} />Agenda</h3>
      <p className="font-bold text-sm">{24 + day} de dezembro de 2026</p>
      <div className="flex items-center gap-1 min-w-0">
        <Button variant="ghost" size="icon" className="h-7 w-7 shrink-0" aria-label="Semana anterior" onClick={() => { setWeek(week - 1); setDay(-7 + week * 7); }}><ChevronLeft /></Button>
        <div className="flex flex-1 justify-between gap-1 min-w-0">
          {["SEG", "TER", "QUA", "QUI", "SEX", "SÁB", "DOM"].map((label, i) => <button key={label} aria-label={`${label}, ${21 + i + week * 7} de dezembro`} aria-pressed={day === i - 3 + week * 7} onClick={() => { setDay(i - 3 + week * 7); setSelected(null); }} className={cn("flex-1 min-w-0 rounded-lg py-1.5 text-center transition-colors", day === i - 3 + week * 7 ? "bg-primary/15 text-primary" : "text-muted-foreground hover:bg-secondary")}>
            <span className="block text-[8px]">{label}</span><span className="text-xs font-bold">{21 + i + week * 7}</span>
          </button>)}
        </div>
        <Button variant="ghost" size="icon" className="h-7 w-7 shrink-0" aria-label="Próxima semana" onClick={() => { setWeek(week + 1); setDay(7 + week * 7); }}><ChevronRight /></Button>
      </div>
      <div className="flex flex-wrap gap-1" aria-label="Filtrar por profissional">
        {["Todos", "Carlos", "André"].map(name => <button key={name} aria-pressed={professional === name} onClick={() => setProfessional(name)} className={cn("rounded-lg border px-3 py-1.5 text-xs transition-colors", professional === name ? "border-primary/30 bg-primary/10 text-primary" : "border-border text-muted-foreground hover:bg-secondary")}>{name === "Todos" ? "Todos profissionais" : name}</button>)}
      </div>
    </div>
    <Tabs value={tab} onValueChange={value => { setTab(value); setSelected(null); }}>
      <TabsList className="w-full h-auto bg-transparent rounded-none border-y border-border p-0">
        {[['hoje', 'Hoje'], ['futuros', 'Futuros'], ['encerrados', 'Encerrados'], ['todos', 'Todos']].map(([value, label]) => <TabsTrigger key={value} value={value} className="flex-1 min-w-0 rounded-none px-1 py-3 text-xs border-b-2 border-transparent data-[state=active]:border-primary data-[state=active]:text-primary data-[state=active]:bg-primary/5 data-[state=active]:shadow-none">{label}</TabsTrigger>)}
      </TabsList>
      <TabsContent value={tab} className="p-3 mt-0 space-y-2">
        {rows.slice(0, compact ? 3 : 5).map(a => <div key={a.name}>
          <button onClick={() => setSelected(selected === a.name ? null : a.name)} aria-expanded={selected === a.name} className="w-full text-left flex items-center justify-between gap-2 p-3 rounded-lg bg-secondary/40 border border-border hover:border-primary/40 transition-colors">
            <div className="min-w-0"><p className="font-semibold text-xs truncate">{a.time} — {a.name}</p><p className="text-[10px] text-muted-foreground mt-1 truncate">{a.barber} · {a.service}</p></div>
            <span className="text-[9px] shrink-0 px-2 py-1 rounded-full bg-primary/10 text-primary">{a.status}</span>
          </button>
          {selected === a.name && <div className="rounded-lg border border-primary/20 bg-primary/5 p-3 mt-1 text-xs space-y-1"><p className="font-semibold">Detalhes do Agendamento</p><p>Cliente: {a.name}</p><p>Serviço: {a.service}</p><p>Profissional: {a.barber}</p><p className="text-muted-foreground">Agendamento fictício — somente demonstração.</p></div>}
        </div>)}
        {!rows.length && <div className="py-8 text-center text-muted-foreground text-xs"><Clock className="mx-auto mb-2" />Nenhum agendamento encontrado para esta data</div>}
      </TabsContent>
    </Tabs>
  </div>;
}

function DemoComandas() {
  const [active, setActive] = useState("João Silva");
  const [tab, setTab] = useState("abertas");
  const [search, setSearch] = useState("");
  const bills = [{ name: "João Silva", barber: "Carlos", total: "78,00", status: "abertas", items: ["Corte Degradê · R$ 35,00", "Barba · R$ 25,00", "Pomada modeladora · R$ 18,00"] }, { name: "Pedro Santos", barber: "André", total: "25,00", status: "abertas", items: ["Barba · R$ 25,00"] }, { name: "Marcos Alves", barber: "Carlos", total: "35,00", status: "fechadas", items: ["Corte Social · R$ 35,00"] }];
  const selected = bills.find(b => b.name === active && b.status === tab);
  return <div className="space-y-4">
    <div><h3 className="text-xl font-bold">Comandas</h3><p className="text-xs text-muted-foreground mt-1">Controle de consumo dos clientes durante o atendimento.</p></div>
    <div className="relative"><Search size={16} className="absolute left-3 top-3 text-muted-foreground" /><Input aria-label="Buscar comanda por cliente" placeholder="Buscar por cliente..." value={search} onChange={e => setSearch(e.target.value)} className="pl-9 bg-card rounded-lg" /></div>
    <Tabs value={tab} onValueChange={value => { setTab(value); setActive(value === "abertas" ? "João Silva" : "Marcos Alves"); }}>
      <TabsList className="bg-secondary rounded-lg"><TabsTrigger value="abertas">Abertas (2)</TabsTrigger><TabsTrigger value="fechadas">Fechadas (1)</TabsTrigger></TabsList>
      <TabsContent value={tab} className="grid md:grid-cols-2 gap-4">
        <div className="space-y-2">{bills.filter(b => b.status === tab && b.name.toLocaleLowerCase().includes(search.toLocaleLowerCase())).map(b => <button key={b.name} onClick={() => setActive(b.name)} className={cn(panel, "p-4 w-full text-left transition-colors", active === b.name ? "border-primary" : "hover:border-primary/40")}><div className="flex justify-between gap-2"><span className="font-semibold text-sm">{b.name}</span><span className="text-primary font-bold text-sm">R$ {b.total}</span></div><p className="text-xs text-muted-foreground mt-2">{b.barber} · {tab === "abertas" ? "Aberta" : "Fechada · PIX"}</p></button>)}</div>
        {selected && <div className={cn(panel, "p-5 space-y-4")}><h4 className="font-bold">{selected.name}</h4><p className="text-xs text-muted-foreground">{selected.barber} · Detalhes da comanda</p>{selected.items.map(item => <p key={item} className="text-sm pb-2 border-b border-border">{item}</p>)}<p className="font-bold text-primary">Total: R$ {selected.total}</p><p className="text-xs text-muted-foreground">Exemplo ilustrativo. Nenhuma cobrança será realizada.</p></div>}
      </TabsContent>
    </Tabs>
  </div>;
}

export default function AdminDemoPanel({ compact = false, initialView = "dashboard" }: AdminDemoPanelProps) {
  const [view, setView] = useState<DemoView>(initialView);
  const containerRef = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(1);
  useEffect(() => {
    if (!compact || !containerRef.current) return;
    const element = containerRef.current;
    const observer = new ResizeObserver(([entry]) => setScale(Math.min(1, entry.contentRect.width / 900)));
    observer.observe(element);
    return () => observer.disconnect();
  }, [compact]);
  return <div ref={containerRef} data-testid={compact ? "hero-admin-demo" : "product-admin-demo"} className="admin-demo w-full min-w-0 overflow-hidden rounded-xl border border-border bg-background text-foreground font-sans">
    <div className="flex min-w-0" style={compact ? { width: 900, zoom: scale } : undefined}>
      <aside className={cn("shrink-0 bg-sidebar border-r border-border p-2", compact ? "w-36" : "hidden sm:block w-40")}>
        <div className="text-primary font-bold py-3 text-center">Painel Administrativo</div>
        <nav aria-label={compact ? "Navegação da prévia do topo" : "Navegação da demonstração"} className="space-y-1">
          {navigation.map(item => <button key={item.key} aria-label={item.label} aria-pressed={view === item.key} onClick={() => setView(item.key)} className={cn("flex items-center gap-2 rounded-lg text-xs w-full py-2.5 transition-colors", "px-3", view === item.key ? "bg-primary/15 text-primary" : "text-muted-foreground hover:bg-secondary")}><item.icon size={16} className="shrink-0" />{item.label}</button>)}
        </nav>
        {!compact && <p className="text-[10px] text-muted-foreground px-2 mt-8">Ambiente de demonstração<br />Barbearia Exemplo</p>}
      </aside>
      <div className="flex-1 min-w-0">
        <header className="flex items-center justify-between gap-2 px-4 py-3 border-b border-border bg-card"><span className="font-semibold text-xs">Painel Administrativo</span><span className="rounded-full px-2 py-1 text-[9px] bg-primary/10 text-primary">Dados de exemplo</span></header>
        <nav aria-label={compact ? "Telas da prévia do topo" : "Telas da demonstração"} className={cn("flex flex-wrap gap-1 px-3 pt-3", compact ? "hidden" : "sm:hidden")}>{navigation.map(item => <Button key={item.key} size="sm" variant={view === item.key ? "secondary" : "ghost"} className="text-xs h-8" onClick={() => setView(item.key)}>{item.label}</Button>)}</nav>
        <div className={cn("min-w-0 space-y-4", compact ? "p-3" : "p-4 sm:p-6")}>
          {view === "dashboard" && <>
            <div className={cn(panel, "p-4")}><h3 className="font-bold text-base">Bem-vindo, Carlos!</h3><p className="text-[11px] text-muted-foreground mt-1">Quinta-feira, 24 de dezembro de 2026</p></div>
            <div className={cn("grid gap-2", compact ? "grid-cols-4" : "grid-cols-2 xl:grid-cols-4")}>{stats.map(stat => <div key={stat.label} className="flex items-center gap-2 rounded-xl border border-primary/20 bg-primary/10 p-3 min-w-0"><stat.icon size={18} className="text-primary shrink-0" /><div className="min-w-0"><p className="text-[9px] text-muted-foreground">{stat.label}</p><p className="font-bold text-xl">{stat.value}</p></div></div>)}</div>
            <div className={cn("grid gap-4 min-w-0", compact ? "grid-cols-3" : "lg:grid-cols-3")}><div className={cn("min-w-0 space-y-4", compact ? "col-span-2" : "lg:col-span-2")}><DemoAgenda compact={compact} /><DemoChart compact={compact} /></div><div className="space-y-4 min-w-0">
              <div className={cn(panel, "p-4")}><h3 className="flex items-center gap-2 font-bold text-sm mb-3"><Zap size={17} className="text-primary" />Ações Rápidas</h3><div className="flex flex-wrap gap-2">{navigation.slice(1).map(item => <Button key={item.key} variant="secondary" size="sm" className="text-xs rounded-lg" onClick={() => setView(item.key)}><item.icon size={14} />{item.label}</Button>)}</div></div>
              <div className={cn(panel, "p-4")}><h3 className="flex items-center gap-2 font-bold text-sm mb-3"><Bell size={17} className="text-primary" />Avisos Importantes</h3><p className="text-xs rounded-lg border border-primary/20 bg-primary/5 p-3">Você tem 1 agendamento aguardando confirmação.</p><p className="text-xs text-muted-foreground mt-3">Tudo pronto para receber seus clientes.</p></div>
            </div></div>
          </>}
          {view === "agenda" && <DemoAgenda compact={compact} />}
          {view === "financeiro" && <><h3 className="text-xl font-bold">Financeiro</h3><div className="grid grid-cols-1 sm:grid-cols-3 gap-3">{[{ label: "Faturamento do Mês", value: "R$ 18.420,00" }, { label: "Total de Agendamentos", value: "342" }, { label: "Ticket Médio", value: "R$ 53,86" }].map(stat => <div key={stat.label} className={cn(panel, "p-4")}><p className="text-xs text-muted-foreground">{stat.label}</p><p className="text-lg font-bold mt-2">{stat.value}</p></div>)}</div><DemoChart finance compact={compact} /><div className={cn(panel, "p-4")}><h4 className="font-semibold text-sm mb-3">Serviços por Tipo</h4>{[{ name: "Corte", value: 62 }, { name: "Barba", value: 26 }, { name: "Outros", value: 12 }].map(service => <div key={service.name} className="mb-3"><p className="flex justify-between text-xs mb-1"><span>{service.name}</span><span>{service.value}%</span></p><div className="h-2 bg-secondary rounded-full"><div className="h-full bg-primary rounded-full" style={{ width: `${service.value}%` }} /></div></div>)}</div></>}
          {view === "comandas" && <DemoComandas />}
        </div>
        <p className="px-4 pb-4 text-[10px] text-muted-foreground">Demonstração interativa · sem acesso a dados reais · nenhuma alteração é salva.</p>
      </div>
    </div>
  </div>;
}
