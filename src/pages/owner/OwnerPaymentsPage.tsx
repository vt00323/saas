import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "@/hooks/use-toast";
import { Plus, DollarSign } from "lucide-react";
import { format } from "date-fns";

const OwnerPaymentsPage = () => {
  const queryClient = useQueryClient();
  const [statusFilter, setStatusFilter] = useState("all");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [formBarbershop, setFormBarbershop] = useState("");
  const [formAmount, setFormAmount] = useState("");
  const [formMethod, setFormMethod] = useState("pix");
  const [formNotes, setFormNotes] = useState("");

  const { data: payments, isLoading } = useQuery({
    queryKey: ["owner-payments"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("owner_payments")
        .select("*, barbershops(name), plans(name)")
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data || [];
    },
  });

  const { data: barbershops } = useQuery({
    queryKey: ["owner-barbershops-list"],
    queryFn: async () => {
      const { data } = await supabase.from("barbershops").select("id, name").order("name");
      return data || [];
    },
  });

  const createPayment = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.from("owner_payments").insert({
        barbershop_id: formBarbershop,
        amount: Number(formAmount),
        status: "paid",
        payment_method: formMethod,
        notes: formNotes || null,
        paid_at: new Date().toISOString(),
      } as any);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["owner-payments"] });
      toast({ title: "Pagamento registrado!" });
      setDialogOpen(false);
      setFormBarbershop("");
      setFormAmount("");
      setFormNotes("");
    },
    onError: (err: Error) => {
      toast({ title: "Erro", description: err.message, variant: "destructive" });
    },
  });

  const filtered = (payments || []).filter((p: any) => {
    if (statusFilter === "all") return true;
    return p.status === statusFilter;
  });

  const totalPaid = (payments || []).filter((p: any) => p.status === "paid").reduce((s: number, p: any) => s + Number(p.amount), 0);
  const totalPending = (payments || []).filter((p: any) => p.status === "pending").reduce((s: number, p: any) => s + Number(p.amount), 0);

  if (isLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-8 w-48" />
        <div className="grid grid-cols-2 gap-4">
          <Skeleton className="h-24" />
          <Skeleton className="h-24" />
        </div>
        <Skeleton className="h-64" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Pagamentos</h1>
        <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
          <DialogTrigger asChild>
            <Button><Plus size={16} className="mr-1" /> Registrar Pagamento</Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader><DialogTitle>Registrar Pagamento Manual</DialogTitle></DialogHeader>
            <div className="space-y-4">
              <div>
                <Label>Tenant</Label>
                <Select value={formBarbershop} onValueChange={setFormBarbershop}>
                  <SelectTrigger><SelectValue placeholder="Selecione..." /></SelectTrigger>
                  <SelectContent>
                    {(barbershops || []).map((b: any) => (
                      <SelectItem key={b.id} value={b.id}>{b.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>Valor (R$)</Label>
                <Input type="number" step="0.01" value={formAmount} onChange={e => setFormAmount(e.target.value)} />
              </div>
              <div>
                <Label>Método</Label>
                <Select value={formMethod} onValueChange={setFormMethod}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="pix">Pix</SelectItem>
                    <SelectItem value="boleto">Boleto</SelectItem>
                    <SelectItem value="cartao">Cartão</SelectItem>
                    <SelectItem value="dinheiro">Dinheiro</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>Observação</Label>
                <Input value={formNotes} onChange={e => setFormNotes(e.target.value)} placeholder="Opcional" />
              </div>
              <Button
                onClick={() => createPayment.mutate()}
                disabled={!formBarbershop || !formAmount || createPayment.isPending}
                className="w-full"
              >
                {createPayment.isPending ? "Salvando..." : "Registrar"}
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <Card className="border-green-500/30 bg-green-500/5">
          <CardContent className="p-4 flex items-center gap-3">
            <DollarSign className="text-green-500" size={20} />
            <div>
              <p className="text-2xl font-bold">R$ {totalPaid.toFixed(2)}</p>
              <p className="text-xs text-muted-foreground">Total recebido</p>
            </div>
          </CardContent>
        </Card>
        <Card className="border-yellow-500/30 bg-yellow-500/5">
          <CardContent className="p-4 flex items-center gap-3">
            <DollarSign className="text-yellow-500" size={20} />
            <div>
              <p className="text-2xl font-bold">R$ {totalPending.toFixed(2)}</p>
              <p className="text-xs text-muted-foreground">Pendente</p>
            </div>
          </CardContent>
        </Card>
      </div>

      <Select value={statusFilter} onValueChange={setStatusFilter}>
        <SelectTrigger className="w-40"><SelectValue /></SelectTrigger>
        <SelectContent>
          <SelectItem value="all">Todos</SelectItem>
          <SelectItem value="paid">Pagos</SelectItem>
          <SelectItem value="pending">Pendentes</SelectItem>
          <SelectItem value="failed">Falhados</SelectItem>
        </SelectContent>
      </Select>

      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Tenant</TableHead>
                <TableHead>Valor</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Método</TableHead>
                <TableHead>Data</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={5} className="text-center py-8 text-muted-foreground">
                    Nenhum pagamento encontrado.
                  </TableCell>
                </TableRow>
              ) : (
                filtered.map((p: any) => (
                  <TableRow key={p.id}>
                    <TableCell className="font-medium">{(p.barbershops as any)?.name || "—"}</TableCell>
                    <TableCell>R$ {Number(p.amount).toFixed(2)}</TableCell>
                    <TableCell>
                      <Badge variant={p.status === "paid" ? "default" : p.status === "failed" ? "destructive" : "secondary"}>
                        {p.status === "paid" ? "Pago" : p.status === "pending" ? "Pendente" : "Falhado"}
                      </Badge>
                    </TableCell>
                    <TableCell>{p.payment_method || "—"}</TableCell>
                    <TableCell>{format(new Date(p.created_at), "dd/MM/yyyy")}</TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
};

export default OwnerPaymentsPage;
