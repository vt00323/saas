import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useTenant } from "@/contexts/TenantContext";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { CheckCircle, Clock, XCircle, AlertCircle, DollarSign } from "lucide-react";

const statusColors: Record<string, string> = {
  pendente: "bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20",
  pago: "bg-green-500/10 text-green-600 dark:text-green-400 border-green-500/20",
  recusado: "bg-red-500/10 text-red-600 dark:text-red-400 border-red-500/20",
  expirado: "bg-muted text-muted-foreground border-border",
  cancelado: "bg-red-500/10 text-red-600 dark:text-red-400 border-red-500/20",
};

const statusIcons: Record<string, React.ElementType> = {
  pendente: Clock,
  pago: CheckCircle,
  recusado: XCircle,
  expirado: AlertCircle,
  cancelado: XCircle,
};

const AdminPedidosPage = () => {
  const { toast } = useToast();
  const { barbershopId } = useTenant();
  const [pedidos, setPedidos] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [filterStatus, setFilterStatus] = useState("all");
  const [filterMethod, setFilterMethod] = useState("all");

  const fetchPedidos = async () => {
    if (!barbershopId) return;
    let query = supabase.from("pedidos").select("*").eq("barbershop_id", barbershopId).order("created_at", { ascending: false });
    if (filterStatus !== "all") query = query.eq("status", filterStatus);
    if (filterMethod !== "all") query = query.eq("payment_method", filterMethod);

    const { data, error } = await query;
    if (error) {
      toast({ title: "Erro", description: error.message, variant: "destructive" });
    } else {
      setPedidos(data || []);
    }
    setLoading(false);
  };

  useEffect(() => {
    fetchPedidos();
  }, [filterStatus, filterMethod]);

  const markAsPaid = async (id: string) => {
    const { error } = await supabase
      .from("pedidos")
      .update({ status: "pago", paid_at: new Date().toISOString() })
      .eq("id", id);

    if (error) {
      toast({ title: "Erro", description: error.message, variant: "destructive" });
    } else {
      toast({ title: "Sucesso", description: "Pedido marcado como pago!" });
      fetchPedidos();
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Pedidos</h1>
        <p className="text-muted-foreground">Gerencie os pagamentos dos clientes</p>
      </div>

      <div className="flex gap-3 flex-wrap">
        <Select value={filterStatus} onValueChange={setFilterStatus}>
          <SelectTrigger className="w-40">
            <SelectValue placeholder="Status" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Todos</SelectItem>
            <SelectItem value="pendente">Pendente</SelectItem>
            <SelectItem value="pago">Pago</SelectItem>
            <SelectItem value="recusado">Recusado</SelectItem>
            <SelectItem value="expirado">Expirado</SelectItem>
            <SelectItem value="cancelado">Cancelado</SelectItem>
          </SelectContent>
        </Select>

        <Select value={filterMethod} onValueChange={setFilterMethod}>
          <SelectTrigger className="w-40">
            <SelectValue placeholder="Método" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Todos</SelectItem>
            <SelectItem value="pix">Pix</SelectItem>
            <SelectItem value="cartao">Cartão</SelectItem>
            <SelectItem value="dinheiro">Dinheiro</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {loading ? (
        <div className="flex justify-center py-12">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
        </div>
      ) : pedidos.length === 0 ? (
        <div className="text-center py-12 text-muted-foreground">
          Nenhum pedido encontrado.
        </div>
      ) : (
        <div className="bg-card border border-border rounded-xl overflow-hidden">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Cliente</TableHead>
                <TableHead>Descrição</TableHead>
                <TableHead>Valor</TableHead>
                <TableHead>Método</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Data</TableHead>
                <TableHead>Ações</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {pedidos.map((p) => {
                const Icon = statusIcons[p.status] || Clock;
                return (
                  <TableRow key={p.id}>
                    <TableCell>
                      <div>
                        <p className="font-medium">{p.client_name}</p>
                        {p.client_phone && <p className="text-xs text-muted-foreground">{p.client_phone}</p>}
                      </div>
                    </TableCell>
                    <TableCell className="max-w-[200px] truncate">{p.product_description}</TableCell>
                    <TableCell className="font-bold">R$ {Number(p.amount).toFixed(2)}</TableCell>
                    <TableCell className="capitalize">{p.payment_method}</TableCell>
                    <TableCell>
                      <Badge variant="outline" className={statusColors[p.status]}>
                        <Icon size={12} className="mr-1" />
                        {p.status}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-sm">{new Date(p.created_at).toLocaleDateString("pt-BR")}</TableCell>
                    <TableCell>
                      {p.status === "pendente" && (
                        <Button size="sm" variant="outline" onClick={() => markAsPaid(p.id)} className="text-green-600 dark:text-green-400 border-green-500/30 hover:bg-green-500/10">
                          <DollarSign size={14} className="mr-1" /> Marcar Pago
                        </Button>
                      )}
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
      )}
    </div>
  );
};

export default AdminPedidosPage;
