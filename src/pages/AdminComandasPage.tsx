import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useTenant } from "@/contexts/TenantContext";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  CreditCard, Plus, X, Trash2, Check, Search,
  ShoppingCart, Package, Scissors, Clock, DollarSign
} from "lucide-react";
import { Badge } from "@/components/ui/badge";

type Barber = { id: string; name: string };
type Service = { id: string; name: string; price: number };
type Product = { id: string; name: string; price: number; stock: number };

type ComandaItem = {
  id?: string;
  item_type: "service" | "product";
  item_name: string;
  item_id: string | null;
  quantity: number;
  unit_price: number;
  subtotal: number;
};

type Comanda = {
  id: string;
  client_name: string;
  client_phone: string | null;
  barber_id: string | null;
  status: string;
  payment_method: string | null;
  total: number;
  discount: number;
  notes: string | null;
  opened_at: string;
  closed_at: string | null;
  barbers?: { name: string } | null;
};

const AdminComandasPage = () => {
  const { barbershopId } = useTenant();
  const { toast } = useToast();
  const [tab, setTab] = useState<"abertas" | "fechadas">("abertas");
  const [comandas, setComandasState] = useState<Comanda[]>([]);
  const [barbers, setBarbers] = useState<Barber[]>([]);
  const [services, setServices] = useState<Service[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");

  // New comanda form
  const [showNew, setShowNew] = useState(false);
  const [newClientName, setNewClientName] = useState("");
  const [newClientPhone, setNewClientPhone] = useState("");
  const [newBarberId, setNewBarberId] = useState("");

  // Active comanda detail
  const [activeComanda, setActiveComanda] = useState<string | null>(null);
  const [comandaItems, setComandaItems] = useState<ComandaItem[]>([]);
  const [addItemType, setAddItemType] = useState<"service" | "product">("service");
  const [addItemId, setAddItemId] = useState("");
  const [addItemQty, setAddItemQty] = useState(1);
  const [discount, setDiscount] = useState(0);
  const [paymentMethod, setPaymentMethod] = useState("");
  const [closingNotes, setClosingNotes] = useState("");

  const fetchComandas = async () => {
    if (!barbershopId) return;
    const { data } = await supabase
      .from("comandas")
      .select("*, barbers(name)")
      .eq("barbershop_id", barbershopId)
      .order("opened_at", { ascending: false });
    if (data) setComandasState(data as Comanda[]);
  };

  useEffect(() => {
    const load = async () => {
      await Promise.all([
        fetchComandas(),
        supabase.from("barbers").select("id, name").eq("is_active", true).eq("barbershop_id", barbershopId!).then(r => { if (r.data) setBarbers(r.data); }),
        supabase.from("services").select("id, name, price").eq("is_active", true).eq("barbershop_id", barbershopId!).then(r => { if (r.data) setServices(r.data); }),
        supabase.from("products").select("id, name, price, stock").eq("is_active", true).eq("barbershop_id", barbershopId!).then(r => { if (r.data) setProducts(r.data); }),
      ]);
      setLoading(false);
    };
    load();
  }, []);

  const openComandas = comandas.filter(c => c.status === "aberta" && c.client_name.toLowerCase().includes(search.toLowerCase()));
  const closedComandas = comandas.filter(c => c.status === "fechada" && c.client_name.toLowerCase().includes(search.toLowerCase()));

  const handleCreateComanda = async () => {
    if (!newClientName.trim()) {
      toast({ title: "Preencha o nome do cliente", variant: "destructive" });
      return;
    }
    const { error } = await supabase.from("comandas").insert({
      client_name: newClientName.trim(),
      client_phone: newClientPhone.trim() || null,
      barber_id: newBarberId || null,
      barbershop_id: barbershopId!,
    });
    if (error) {
      toast({ title: "Erro ao criar comanda", description: error.message, variant: "destructive" });
    } else {
      toast({ title: "Comanda aberta!" });
      setShowNew(false);
      setNewClientName("");
      setNewClientPhone("");
      setNewBarberId("");
      fetchComandas();
    }
  };

  const handleOpenDetail = async (comandaId: string) => {
    setActiveComanda(comandaId);
    const comanda = comandas.find(c => c.id === comandaId);
    if (comanda) {
      setDiscount(comanda.discount);
      setPaymentMethod(comanda.payment_method || "");
      setClosingNotes(comanda.notes || "");
    }
    const { data } = await supabase
      .from("comanda_items")
      .select("*")
      .eq("comanda_id", comandaId)
      .order("created_at", { ascending: true });
    if (data) setComandaItems(data as ComandaItem[]);
  };

  const handleAddItem = async () => {
    if (!activeComanda || !addItemId) return;
    const source = addItemType === "service" ? services : products;
    const item = source.find(s => s.id === addItemId);
    if (!item) return;

    const subtotal = item.price * addItemQty;
    const { error } = await supabase.from("comanda_items").insert({
      comanda_id: activeComanda,
      item_type: addItemType,
      item_name: item.name,
      item_id: addItemId,
      quantity: addItemQty,
      unit_price: item.price,
      subtotal,
    });
    if (error) {
      toast({ title: "Erro ao adicionar item", description: error.message, variant: "destructive" });
      return;
    }
    // Update total
    const newItems = [...comandaItems, { item_type: addItemType, item_name: item.name, item_id: addItemId, quantity: addItemQty, unit_price: item.price, subtotal } as ComandaItem];
    const newTotal = newItems.reduce((sum, i) => sum + i.subtotal, 0);
    await supabase.from("comandas").update({ total: newTotal }).eq("id", activeComanda);

    setAddItemId("");
    setAddItemQty(1);
    handleOpenDetail(activeComanda);
    fetchComandas();
  };

  const handleRemoveItem = async (itemId: string) => {
    if (!activeComanda) return;
    await supabase.from("comanda_items").delete().eq("id", itemId);
    const updatedItems = comandaItems.filter(i => i.id !== itemId);
    const newTotal = updatedItems.reduce((sum, i) => sum + i.subtotal, 0);
    await supabase.from("comandas").update({ total: newTotal }).eq("id", activeComanda);
    handleOpenDetail(activeComanda);
    fetchComandas();
  };

  const handleCloseComanda = async () => {
    if (!activeComanda) return;
    if (!paymentMethod) {
      toast({ title: "Selecione a forma de pagamento", variant: "destructive" });
      return;
    }
    const comanda = comandas.find(c => c.id === activeComanda);
    if (!comanda) return;
    const finalTotal = comanda.total - discount;

    const { error } = await supabase.from("comandas").update({
      status: "fechada",
      payment_method: paymentMethod,
      discount,
      total: finalTotal > 0 ? finalTotal : 0,
      notes: closingNotes || null,
      closed_at: new Date().toISOString(),
    }).eq("id", activeComanda);

    if (error) {
      toast({ title: "Erro ao fechar comanda", description: error.message, variant: "destructive" });
    } else {
      toast({ title: "Comanda fechada com sucesso!" });
      setActiveComanda(null);
      fetchComandas();
    }
  };

  const handleDeleteComanda = async (id: string) => {
    await supabase.from("comandas").delete().eq("id", id);
    if (activeComanda === id) setActiveComanda(null);
    fetchComandas();
  };

  const activeComandaData = comandas.find(c => c.id === activeComanda);
  const itemsTotal = comandaItems.reduce((sum, i) => sum + i.subtotal, 0);

  if (loading) return <div className="flex items-center justify-center h-64 text-muted-foreground">Carregando...</div>;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-4">
        <div>
          <h1 className="text-2xl font-bold">Comandas</h1>
          <p className="text-muted-foreground text-sm">Controle de consumo dos clientes durante o atendimento.</p>
        </div>
        <Button onClick={() => setShowNew(true)} className="gap-2">
          <Plus size={18} /> Nova Comanda
        </Button>
      </div>

      {/* New Comanda Form */}
      {showNew && (
        <div className="bg-card border border-border rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-bold">Abrir Nova Comanda</h2>
            <button onClick={() => setShowNew(false)}><X size={20} className="text-muted-foreground" /></button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <Label>Nome do Cliente *</Label>
              <Input value={newClientName} onChange={e => setNewClientName(e.target.value)} placeholder="Nome" className="mt-1" />
            </div>
            <div>
              <Label>Telefone</Label>
              <Input value={newClientPhone} onChange={e => setNewClientPhone(e.target.value)} placeholder="(00) 00000-0000" className="mt-1" />
            </div>
            <div>
              <Label>Profissional</Label>
              <Select value={newBarberId} onValueChange={setNewBarberId}>
                <SelectTrigger className="mt-1"><SelectValue placeholder="Selecione" /></SelectTrigger>
                <SelectContent>
                  {barbers.map(b => <SelectItem key={b.id} value={b.id}>{b.name}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
          </div>
          <Button onClick={handleCreateComanda} className="gap-2">
            <ShoppingCart size={16} /> Abrir Comanda
          </Button>
        </div>
      )}

      {/* Search */}
      <div className="relative">
        <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
        <Input value={search} onChange={e => setSearch(e.target.value)} placeholder="Buscar por cliente..." className="pl-9" />
      </div>

      {/* Tabs */}
      <div className="inline-flex gap-1 rounded-lg bg-secondary p-1">
        <button onClick={() => setTab("abertas")} aria-pressed={tab === "abertas"} className={`px-3 py-2 rounded-md text-xs font-medium transition-colors ${tab === "abertas" ? "bg-card text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"}`}>
          Abertas ({openComandas.length})
        </button>
        <button onClick={() => setTab("fechadas")} aria-pressed={tab === "fechadas"} className={`px-3 py-2 rounded-md text-xs font-medium transition-colors ${tab === "fechadas" ? "bg-card text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"}`}>
          Fechadas ({closedComandas.length})
        </button>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-2 items-start gap-4">
        {/* Comandas List */}
        <div className="space-y-3">
          {(tab === "abertas" ? openComandas : closedComandas).length === 0 && (
            <div className="bg-card border border-border rounded-xl p-8 text-center text-muted-foreground">
              Nenhuma comanda {tab === "abertas" ? "aberta" : "fechada"}
            </div>
          )}
          {(tab === "abertas" ? openComandas : closedComandas).map(c => (
            <button
              type="button"
              key={c.id}
              onClick={() => handleOpenDetail(c.id)}
              aria-pressed={activeComanda === c.id}
              className={`w-full text-left bg-card border rounded-xl p-4 cursor-pointer transition-colors hover:border-primary/50 ${activeComanda === c.id ? "border-primary" : "border-border"}`}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0 break-words">
                  <p className="font-semibold">{c.client_name}</p>
                  <p className="text-xs text-muted-foreground">
                    {c.barbers?.name || "Sem profissional"} · {new Date(c.opened_at).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })}
                  </p>
                </div>
                <div className="shrink-0 text-right space-y-1">
                  <span className="block font-bold text-sm text-primary">
                    R$ {Number(c.total).toFixed(2)}
                  </span>
                  <span className="text-[10px] text-muted-foreground">{c.status === "aberta" ? "Aberta" : "Fechada"}</span>
                </div>
              </div>
              {c.status === "fechada" && c.payment_method && (
                <p className="text-xs text-muted-foreground mt-1">Pago com: {c.payment_method}</p>
              )}
            </button>
          ))}
        </div>

        {/* Comanda Detail Panel */}
        {activeComandaData && (
          <div className="bg-card border border-border rounded-xl p-5 space-y-5 xl:sticky xl:top-6">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="font-bold text-lg">{activeComandaData.client_name}</h2>
                <p className="text-xs text-muted-foreground">{activeComandaData.barbers?.name || "Sem profissional"}</p>
              </div>
              <div className="flex gap-2">
                <Badge variant={activeComandaData.status === "aberta" ? "default" : "secondary"}>
                  {activeComandaData.status === "aberta" ? "Aberta" : "Fechada"}
                </Badge>
                {activeComandaData.status === "aberta" && (
                  <button onClick={() => handleDeleteComanda(activeComandaData.id)} className="text-destructive hover:text-destructive/80">
                    <Trash2 size={16} />
                  </button>
                )}
              </div>
            </div>

            {/* Items list */}
            <div className="space-y-2">
              <h3 className="text-sm font-semibold text-muted-foreground">Itens</h3>
              {comandaItems.length === 0 && <p className="text-sm text-muted-foreground">Nenhum item adicionado</p>}
              {comandaItems.map(item => (
                <div key={item.id} className="flex items-center justify-between gap-3 border-b border-border py-3">
                  <div className="flex items-center gap-2 min-w-0">
                    {item.item_type === "service" ? <Scissors size={14} className="text-primary" /> : <Package size={14} className="text-primary" />}
                    <div>
                      <p className="text-sm font-medium">{item.item_name}</p>
                      <p className="text-xs text-muted-foreground">{item.quantity}x R$ {Number(item.unit_price).toFixed(2)}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-semibold">R$ {Number(item.subtotal).toFixed(2)}</span>
                    {activeComandaData.status === "aberta" && item.id && (
                      <button onClick={(e) => { e.stopPropagation(); handleRemoveItem(item.id!); }} className="text-destructive/60 hover:text-destructive">
                        <X size={14} />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>

            {/* Add item (only if open) */}
            {activeComandaData.status === "aberta" && (
              <div className="space-y-3 border-t border-border pt-4">
                <h3 className="text-sm font-semibold text-muted-foreground">Adicionar Item</h3>
                <div className="flex gap-2">
                  <Button variant={addItemType === "service" ? "default" : "outline"} size="sm" onClick={() => { setAddItemType("service"); setAddItemId(""); }}>
                    <Scissors size={14} className="mr-1" /> Serviço
                  </Button>
                  <Button variant={addItemType === "product" ? "default" : "outline"} size="sm" onClick={() => { setAddItemType("product"); setAddItemId(""); }}>
                    <Package size={14} className="mr-1" /> Produto
                  </Button>
                </div>
                <div className="flex gap-2">
                  <Select value={addItemId} onValueChange={setAddItemId}>
                    <SelectTrigger className="flex-1"><SelectValue placeholder={`Selecione o ${addItemType === "service" ? "serviço" : "produto"}`} /></SelectTrigger>
                    <SelectContent>
                      {(addItemType === "service" ? services : products).map(s => (
                        <SelectItem key={s.id} value={s.id}>
                          {s.name} - R$ {Number(s.price).toFixed(2)}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <Input type="number" min={1} value={addItemQty} onChange={e => setAddItemQty(parseInt(e.target.value) || 1)} className="w-16" />
                  <Button size="sm" onClick={handleAddItem}><Plus size={16} /></Button>
                </div>
              </div>
            )}

            {/* Totals */}
            <div className="border-t border-border pt-4 space-y-2">
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">Subtotal</span>
                <span>R$ {itemsTotal.toFixed(2)}</span>
              </div>
              {activeComandaData.status === "aberta" ? (
                <>
                  <div className="flex justify-between items-center text-sm">
                    <span className="text-muted-foreground">Desconto</span>
                    <Input type="number" min={0} value={discount} onChange={e => setDiscount(parseFloat(e.target.value) || 0)} className="w-28 text-right h-8" />
                  </div>
                  <div className="flex justify-between text-lg font-bold">
                    <span>Total</span>
                    <span className="text-primary">R$ {(itemsTotal - discount > 0 ? itemsTotal - discount : 0).toFixed(2)}</span>
                  </div>
                  <div className="space-y-2 pt-2">
                    <Label>Forma de Pagamento</Label>
                    <Select value={paymentMethod} onValueChange={setPaymentMethod}>
                      <SelectTrigger><SelectValue placeholder="Selecione" /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="Dinheiro">Dinheiro</SelectItem>
                        <SelectItem value="Pix">Pix</SelectItem>
                        <SelectItem value="Crédito">Crédito</SelectItem>
                        <SelectItem value="Débito">Débito</SelectItem>
                      </SelectContent>
                    </Select>
                    <Textarea value={closingNotes} onChange={e => setClosingNotes(e.target.value)} placeholder="Observações..." rows={2} />
                    <Button onClick={handleCloseComanda} className="w-full gap-2 bg-primary hover:bg-primary/90 text-primary-foreground">
                      <Check size={16} /> Fechar Comanda
                    </Button>
                  </div>
                </>
              ) : (
                <>
                  {activeComandaData.discount > 0 && (
                    <div className="flex justify-between text-sm">
                      <span className="text-muted-foreground">Desconto</span>
                      <span>- R$ {Number(activeComandaData.discount).toFixed(2)}</span>
                    </div>
                  )}
                  <div className="flex justify-between text-lg font-bold">
                    <span>Total Pago</span>
                    <span className="text-primary">R$ {Number(activeComandaData.total).toFixed(2)}</span>
                  </div>
                  {activeComandaData.notes && (
                    <p className="text-xs text-muted-foreground">Obs: {activeComandaData.notes}</p>
                  )}
                </>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default AdminComandasPage;
