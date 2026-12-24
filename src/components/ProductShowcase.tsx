import { motion } from "framer-motion";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";

const AgendaPanel = () => (
  <div className="bg-background border border-border/60 rounded-sm overflow-hidden">
    <div className="flex items-center justify-between px-4 py-3 border-b border-border/60">
      <span className="font-mono text-xs text-muted-foreground">AGENDA · SEG 30 MAR</span>
      <span className="font-mono text-xs text-primary">HOJE</span>
    </div>
    <div className="divide-y divide-border/40">
      {[
        { time: "09:00", name: "João Silva", service: "Corte + Barba", barber: "Carlos", status: "Confirmado", ok: true },
        { time: "09:45", name: "Pedro Santos", service: "Barba", barber: "André", status: "Confirmado", ok: true },
        { time: "10:30", name: "Lucas Lima", service: "Corte Degradê", barber: "Carlos", status: "Pendente", ok: false },
        { time: "11:15", name: "Rafael Costa", service: "Corte Social", barber: "André", status: "Confirmado", ok: true },
        { time: "14:00", name: "Marcos Alves", service: "Barba + Sobrancelha", barber: "Carlos", status: "Confirmado", ok: true },
      ].map((r) => (
        <div key={r.time} className="flex items-center gap-4 px-4 py-3">
          <span className="font-mono text-sm font-semibold text-primary w-12">{r.time}</span>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-medium truncate">{r.name}</p>
            <p className="text-xs text-muted-foreground truncate">{r.service} · {r.barber}</p>
          </div>
          <span className={`text-[10px] font-mono px-2 py-0.5 rounded-sm border ${r.ok ? "border-green-500/30 text-green-500" : "border-amber-500/30 text-amber-500"}`}>
            {r.status}
          </span>
        </div>
      ))}
    </div>
  </div>
);

const FinanceiroPanel = () => (
  <div className="bg-background border border-border/60 rounded-sm overflow-hidden">
    <div className="px-4 py-3 border-b border-border/60">
      <span className="font-mono text-xs text-muted-foreground">FATURAMENTO · MARÇO 2026</span>
    </div>
    <div className="p-4 space-y-4">
      <div className="grid grid-cols-3 gap-3">
        {[
          { label: "Faturamento", value: "R$ 18.420", delta: "+12%" },
          { label: "Atendimentos", value: "342", delta: "+8%" },
          { label: "Ticket médio", value: "R$ 53,86", delta: "+4%" },
        ].map((k) => (
          <div key={k.label} className="border border-border/60 rounded-sm p-3">
            <p className="font-mono text-[10px] text-muted-foreground mb-1">{k.label.toUpperCase()}</p>
            <p className="text-lg font-semibold">{k.value}</p>
            <p className="font-mono text-[10px] text-green-500">{k.delta}</p>
          </div>
        ))}
      </div>
      <div className="flex items-end gap-1.5 h-24 border border-border/60 rounded-sm p-3">
        {[35, 45, 55, 40, 70, 85, 60, 75, 90, 68, 82, 78].map((h, i) => (
          <div key={i} className="flex-1 bg-primary/70 rounded-sm" style={{ height: `${h}%` }} />
        ))}
      </div>
    </div>
  </div>
);

const ComandaPanel = () => (
  <div className="bg-background border border-border/60 rounded-sm overflow-hidden">
    <div className="px-4 py-3 border-b border-border/60 flex items-center justify-between">
      <span className="font-mono text-xs text-muted-foreground">COMANDA #042 · JOÃO SILVA</span>
      <span className="font-mono text-xs text-primary">ABERTA</span>
    </div>
    <div className="p-4 space-y-3">
      {[
        { name: "Corte Degradê", price: "R$ 35,00" },
        { name: "Barba", price: "R$ 25,00" },
        { name: "Pomada modeladora", price: "R$ 18,00" },
      ].map((i) => (
        <div key={i.name} className="flex items-center justify-between text-sm border-b border-border/40 pb-2">
          <span>{i.name}</span>
          <span className="font-mono">{i.price}</span>
        </div>
      ))}
      <div className="flex items-center justify-between pt-2">
        <span className="font-semibold">Total</span>
        <span className="font-mono font-semibold text-primary">R$ 78,00</span>
      </div>
      <div className="grid grid-cols-2 gap-2 pt-2">
        <button className="py-2 text-xs font-mono border border-border rounded-sm">PIX</button>
        <button className="py-2 text-xs font-mono bg-primary text-primary-foreground rounded-sm">CARTÃO</button>
      </div>
    </div>
  </div>
);

const ProductShowcase = () => {
  return (
    <section id="produto" className="py-20 sm:py-28 px-5 sm:px-8 border-t border-border">
      <div className="max-w-7xl mx-auto">
        <div className="grid lg:grid-cols-12 gap-8 mb-10 sm:mb-12 items-end">
          <div className="lg:col-span-7">
            <p className="font-mono text-xs tracking-[0.2em] uppercase text-primary mb-4">04 · Produto</p>
            <h2 className="font-display text-3xl sm:text-4xl md:text-5xl leading-[1.05] tracking-tight">
              A interface real, em tamanho real.
            </h2>
          </div>
          <p className="lg:col-span-5 text-base text-muted-foreground leading-relaxed">
            Sem mockups fictícios. Veja o painel que você vai usar todos os dias.
          </p>
        </div>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: "-60px" }}
          transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
          className="border border-border bg-card/30 rounded-sm p-2 sm:p-4"
        >
          <Tabs defaultValue="agenda">
            <TabsList className="bg-transparent border-b border-border/60 rounded-none w-full justify-start gap-6 px-2 h-auto pb-2">
              <TabsTrigger value="agenda" className="font-mono text-xs tracking-widest data-[state=active]:text-primary data-[state=active]:bg-transparent rounded-none px-0">AGENDA</TabsTrigger>
              <TabsTrigger value="financeiro" className="font-mono text-xs tracking-widest data-[state=active]:text-primary data-[state=active]:bg-transparent rounded-none px-0">FINANCEIRO</TabsTrigger>
              <TabsTrigger value="comanda" className="font-mono text-xs tracking-widest data-[state=active]:text-primary data-[state=active]:bg-transparent rounded-none px-0">COMANDA</TabsTrigger>
            </TabsList>
            <div className="pt-4">
              <TabsContent value="agenda"><AgendaPanel /></TabsContent>
              <TabsContent value="financeiro"><FinanceiroPanel /></TabsContent>
              <TabsContent value="comanda"><ComandaPanel /></TabsContent>
            </div>
          </Tabs>
        </motion.div>
      </div>
    </section>
  );
};

export default ProductShowcase;
