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
  Plus, X, Trash2, Check, Search, Edit2, DollarSign,
  CalendarDays, AlertTriangle, CheckCircle2, Clock
} from "lucide-react";
import { Badge } from "@/components/ui/badge";

type AccountType = "payable" | "receivable";

type FinancialAccount = {
  id: string;
  type: string;
  title: string;
  description: string | null;
  amount: number;
  due_date: string;
  paid_date: string | null;
  status: string;
  category: string | null;
  payment_method: string | null;
  recurrence: string | null;
  created_at: string;
};

const CATEGORIES_PAYABLE = ["Aluguel", "Produtos", "Equipamentos", "Água/Luz", "Internet", "Salários", "Comissões", "Marketing", "Manutenção", "Outros"];
const CATEGORIES_RECEIVABLE = ["Serviços", "Produtos", "Comissão", "Aluguel de Cadeira", "Outros"];

interface Props {
  type: AccountType;
}

const FinancialAccountsPage = ({ type }: Props) => {
  const { toast } = useToast();
  const { barbershopId } = useTenant();
  const [accounts, setAccounts] = useState<FinancialAccount[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [filterStatus, setFilterStatus] = useState("all");

  // Form
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [amount, setAmount] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [category, setCategory] = useState("");
  const [recurrence, setRecurrence] = useState("none");

  // Pay modal
  const [payingId, setPayingId] = useState<string | null>(null);
  const [paymentMethod, setPaymentMethod] = useState("");
  const [paidDate, setPaidDate] = useState(new Date().toISOString().split("T")[0]);

  const isPayable = type === "payable";
  const categories = isPayable ? CATEGORIES_PAYABLE : CATEGORIES_RECEIVABLE;
  const pageTitle = isPayable ? "Contas a Pagar" : "Contas a Receber";

  const fetchAccounts = async () => {
    if (!barbershopId) return;
    const { data } = await supabase
      .from("financial_accounts")
      .select("*")
      .eq("type", type)
      .eq("barbershop_id", barbershopId)
      .order("due_date", { ascending: true });
    if (data) setAccounts(data as FinancialAccount[]);
    setLoading(false);
  };

  useEffect(() => {
    setLoading(true);
    fetchAccounts();
  }, [type]);

  const filtered = accounts.filter(a => {
    const matchSearch = a.title.toLowerCase().includes(search.toLowerCase());
    const matchStatus = filterStatus === "all" || a.status === filterStatus;
    return matchSearch && matchStatus;
  });

  const totalPending = accounts.filter(a => a.status === "pendente").reduce((s, a) => s + Number(a.amount), 0);
  const totalPaid = accounts.filter(a => a.status === "pago").reduce((s, a) => s + Number(a.amount), 0);
  const totalOverdue = accounts.filter(a => a.status === "pendente" && new Date(a.due_date) < new Date()).length;

  const resetForm = () => {
    setTitle(""); setDescription(""); setAmount(""); setDueDate(""); setCategory(""); setRecurrence("none");
    setEditingId(null); setShowForm(false);
  };

  const handleEdit = (account: FinancialAccount) => {
    setEditingId(account.id);
    setTitle(account.title);
    setDescription(account.description || "");
    setAmount(String(account.amount));
    setDueDate(account.due_date);
    setCategory(account.category || "");
    setRecurrence(account.recurrence || "none");
    setShowForm(true);
  };

  const handleSave = async () => {
    if (!title.trim() || !amount || !dueDate) {
      toast({ title: "Preencha os campos obrigatórios", variant: "destructive" });
      return;
    }
    const payload = {
      type,
      title: title.trim(),
      description: description.trim() || null,
      amount: parseFloat(amount),
      due_date: dueDate,
      category: category || null,
      recurrence,
      barbershop_id: barbershopId!,
    };

    if (editingId) {
      const { error } = await supabase.from("financial_accounts").update(payload).eq("id", editingId);
      if (error) { toast({ title: "Erro", description: error.message, variant: "destructive" }); return; }
      toast({ title: "Conta atualizada!" });
    } else {
      const { error } = await supabase.from("financial_accounts").insert(payload);
      if (error) { toast({ title: "Erro", description: error.message, variant: "destructive" }); return; }
      toast({ title: "Conta registrada!" });
    }
    resetForm();
    fetchAccounts();
  };

  const handlePay = async () => {
    if (!payingId || !paymentMethod) {
      toast({ title: "Selecione a forma de pagamento", variant: "destructive" });
      return;
    }
    const { error } = await supabase.from("financial_accounts").update({
      status: "pago",
      paid_date: paidDate,
      payment_method: paymentMethod,
    }).eq("id", payingId);
    if (error) { toast({ title: "Erro", description: error.message, variant: "destructive" }); return; }
    toast({ title: isPayable ? "Conta paga!" : "Recebimento confirmado!" });
    setPayingId(null);
    setPaymentMethod("");
    fetchAccounts();
  };

  const handleDelete = async (id: string) => {
    await supabase.from("financial_accounts").delete().eq("id", id);
    fetchAccounts();
  };

  const getStatusBadge = (status: string, dueDate: string) => {
    if (status === "pago") return <Badge className="bg-green-600/20 text-green-400 border-green-600/30"><CheckCircle2 size={12} className="mr-1" /> Pago</Badge>;
    if (status === "cancelado") return <Badge variant="secondary">Cancelado</Badge>;
    const overdue = new Date(dueDate) < new Date();
    if (overdue) return <Badge className="bg-red-600/20 text-red-400 border-red-600/30"><AlertTriangle size={12} className="mr-1" /> Atrasado</Badge>;
    return <Badge className="bg-yellow-600/20 text-yellow-400 border-yellow-600/30"><Clock size={12} className="mr-1" /> Pendente</Badge>;
  };

  if (loading) return <div className="flex items-center justify-center h-64 text-muted-foreground">Carregando...</div>;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-4">
        <div>
          <h1 className="text-2xl font-bold">{pageTitle}</h1>
          <p className="text-muted-foreground text-sm">Gerencie suas {isPayable ? "despesas" : "receitas"} e vencimentos.</p>
        </div>
        <Button onClick={() => { resetForm(); setShowForm(true); }} className="gap-2">
          <Plus size={18} /> Nova Conta
        </Button>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-card border border-border rounded-xl p-4">
          <p className="text-xs text-muted-foreground mb-1">Pendente</p>
          <p className="text-xl font-bold text-yellow-400">R$ {totalPending.toFixed(2)}</p>
        </div>
        <div className="bg-card border border-border rounded-xl p-4">
          <p className="text-xs text-muted-foreground mb-1">{isPayable ? "Pago" : "Recebido"}</p>
          <p className="text-xl font-bold text-green-400">R$ {totalPaid.toFixed(2)}</p>
        </div>
        <div className="bg-card border border-border rounded-xl p-4">
          <p className="text-xs text-muted-foreground mb-1">Atrasados</p>
          <p className="text-xl font-bold text-red-400">{totalOverdue}</p>
        </div>
      </div>

      {/* Form */}
      {showForm && (
        <div className="bg-card border border-border rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-bold">{editingId ? "Editar Conta" : "Nova Conta"}</h2>
            <button onClick={resetForm}><X size={20} className="text-muted-foreground" /></button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <Label>Título *</Label>
              <Input value={title} onChange={e => setTitle(e.target.value)} placeholder={isPayable ? "Ex: Aluguel do mês" : "Ex: Comissão João"} className="mt-1" />
            </div>
            <div>
              <Label>Valor *</Label>
              <Input type="number" step="0.01" value={amount} onChange={e => setAmount(e.target.value)} placeholder="0.00" className="mt-1" />
            </div>
            <div>
              <Label>Data de Vencimento *</Label>
              <Input type="date" value={dueDate} onChange={e => setDueDate(e.target.value)} className="mt-1" />
            </div>
            <div>
              <Label>Categoria</Label>
              <Select value={category} onValueChange={setCategory}>
                <SelectTrigger className="mt-1"><SelectValue placeholder="Selecione" /></SelectTrigger>
                <SelectContent>
                  {categories.map(c => <SelectItem key={c} value={c}>{c}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Recorrência</Label>
              <Select value={recurrence} onValueChange={setRecurrence}>
                <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">Única</SelectItem>
                  <SelectItem value="weekly">Semanal</SelectItem>
                  <SelectItem value="monthly">Mensal</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <div>
            <Label>Descrição</Label>
            <Textarea value={description} onChange={e => setDescription(e.target.value)} placeholder="Observações..." rows={2} className="mt-1" />
          </div>
          <Button onClick={handleSave} className="gap-2">
            <Check size={16} /> {editingId ? "Salvar" : "Registrar"}
          </Button>
        </div>
      )}

      {/* Pay Modal */}
      {payingId && (
        <div className="bg-card border border-primary/30 rounded-xl p-5 space-y-4">
          <h2 className="font-bold">{isPayable ? "Confirmar Pagamento" : "Confirmar Recebimento"}</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <Label>Data do {isPayable ? "Pagamento" : "Recebimento"}</Label>
              <Input type="date" value={paidDate} onChange={e => setPaidDate(e.target.value)} className="mt-1" />
            </div>
            <div>
              <Label>Forma de Pagamento</Label>
              <Select value={paymentMethod} onValueChange={setPaymentMethod}>
                <SelectTrigger className="mt-1"><SelectValue placeholder="Selecione" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="Dinheiro">Dinheiro</SelectItem>
                  <SelectItem value="Pix">Pix</SelectItem>
                  <SelectItem value="Crédito">Crédito</SelectItem>
                  <SelectItem value="Débito">Débito</SelectItem>
                  <SelectItem value="Transferência">Transferência</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <div className="flex gap-2">
            <Button onClick={handlePay} className="gap-2 bg-green-600 hover:bg-green-700 text-white">
              <Check size={16} /> Confirmar
            </Button>
            <Button variant="outline" onClick={() => setPayingId(null)}>Cancelar</Button>
          </div>
        </div>
      )}

      {/* Filters */}
      <div className="flex gap-3 flex-wrap">
        <div className="relative flex-1 max-w-sm">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <Input value={search} onChange={e => setSearch(e.target.value)} placeholder="Buscar..." className="pl-9" />
        </div>
        <Select value={filterStatus} onValueChange={setFilterStatus}>
          <SelectTrigger className="w-40"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Todos</SelectItem>
            <SelectItem value="pendente">Pendentes</SelectItem>
            <SelectItem value="pago">Pagos</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* Accounts List */}
      <div className="space-y-3">
        {filtered.length === 0 && (
          <div className="bg-card border border-border rounded-xl p-8 text-center text-muted-foreground">
            Nenhuma conta encontrada
          </div>
        )}
        {filtered.map(account => (
          <div key={account.id} className="bg-card border border-border rounded-xl p-4">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <p className="font-semibold">{account.title}</p>
                  {account.category && <Badge variant="outline" className="text-xs">{account.category}</Badge>}
                  {getStatusBadge(account.status, account.due_date)}
                </div>
                <p className="text-xs text-muted-foreground mt-1">
                  Vencimento: {new Date(account.due_date + "T12:00:00").toLocaleDateString("pt-BR")}
                  {account.paid_date && ` · Pago em: ${new Date(account.paid_date + "T12:00:00").toLocaleDateString("pt-BR")}`}
                  {account.payment_method && ` · ${account.payment_method}`}
                  {account.recurrence && account.recurrence !== "none" && ` · ${account.recurrence === "monthly" ? "Mensal" : "Semanal"}`}
                </p>
                {account.description && <p className="text-xs text-muted-foreground">{account.description}</p>}
              </div>
              <div className="flex items-center gap-3">
                <span className={`font-bold text-lg ${isPayable ? "text-red-400" : "text-green-400"}`}>
                  {isPayable ? "-" : "+"} R$ {Number(account.amount).toFixed(2)}
                </span>
                {account.status === "pendente" && (
                  <div className="flex gap-1">
                    <Button size="sm" variant="outline" onClick={() => { setPayingId(account.id); setPaidDate(new Date().toISOString().split("T")[0]); setPaymentMethod(""); }}>
                      <DollarSign size={14} />
                    </Button>
                    <Button size="sm" variant="ghost" onClick={() => handleEdit(account)}>
                      <Edit2 size={14} />
                    </Button>
                    <Button size="sm" variant="ghost" className="text-destructive" onClick={() => handleDelete(account.id)}>
                      <Trash2 size={14} />
                    </Button>
                  </div>
                )}
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

export default FinancialAccountsPage;
