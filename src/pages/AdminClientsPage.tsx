import { useState, useEffect, useMemo } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useTenant } from "@/contexts/TenantContext";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent } from "@/components/ui/card";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import { Search, Edit2, Phone, User, CheckCircle, ShieldCheck, Mail } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";

type Client = {
  id: string;
  user_id: string;
  full_name: string;
  phone: string | null;
  status: string;
  created_at: string;
};

const statusLabels: Record<string, { label: string; variant: "default" | "secondary" | "destructive" | "outline" }> = {
  active: { label: "Ativo", variant: "default" },
  pending: { label: "Pendente", variant: "secondary" },
  pending_approval: { label: "Aguardando Aprovação", variant: "secondary" },
  disabled: { label: "Desativado", variant: "destructive" },
};

const AdminClientsPage = () => {
  const { barbershopId } = useTenant();
  const [clients, setClients] = useState<Client[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingClient, setEditingClient] = useState<Client | null>(null);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [releasing, setReleasing] = useState<string | null>(null);
  const { toast } = useToast();

  useEffect(() => {
    fetchClients();
  }, []);

  const fetchClients = async () => {
    setLoading(true);
    if (!barbershopId) { setLoading(false); return; }
    const { data: links } = await supabase
      .from("user_barbershops")
      .select("user_id")
      .eq("barbershop_id", barbershopId);
    
    if (!links || links.length === 0) {
      setClients([]);
      setLoading(false);
      return;
    }

    const userIds = links.map(l => l.user_id);
    const { data, error } = await supabase
      .from("profiles")
      .select("id, user_id, full_name, phone, status, created_at")
      .in("user_id", userIds)
      .order("full_name");
    if (error) {
      toast({ title: "Erro ao carregar clientes", description: error.message, variant: "destructive" });
    }
    setClients(data || []);
    setLoading(false);
  };

  const formatPhone = (value: string) => {
    const digits = value.replace(/\D/g, "").slice(0, 11);
    if (digits.length <= 2) return `(${digits}`;
    if (digits.length <= 7) return `(${digits.slice(0, 2)}) ${digits.slice(2)}`;
    return `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7)}`;
  };

  const handlePhoneChange = (value: string) => {
    setPhone(formatPhone(value));
  };

  const filteredClients = useMemo(() => {
    if (!search.trim()) return clients;
    const q = search.toLowerCase();
    return clients.filter(
      c => c.full_name.toLowerCase().includes(q) || (c.phone && c.phone.includes(q))
    );
  }, [clients, search]);

  const openEdit = (client: Client) => {
    setEditingClient(client);
    setName(client.full_name);
    setPhone(client.phone || "");
    setDialogOpen(true);
  };

  const handleSave = async () => {
    if (!name.trim()) {
      toast({ title: "Nome é obrigatório", variant: "destructive" });
      return;
    }

    if (editingClient) {
      const { error } = await supabase
        .from("profiles")
        .update({ full_name: name.trim(), phone: phone || null })
        .eq("id", editingClient.id);
      if (error) {
        toast({ title: "Erro ao atualizar", description: error.message, variant: "destructive" });
        return;
      }
      toast({ title: "Cliente atualizado!" });
    }
    setDialogOpen(false);
    fetchClients();
  };

  const handleReleaseAccess = async (client: Client) => {
    setReleasing(client.user_id);
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session?.access_token) {
        toast({ title: "Sessão expirada", description: "Faça login novamente.", variant: "destructive" });
        return;
      }

      // Confirm email via edge function
      const { data, error } = await supabase.functions.invoke("owner-actions", {
        body: { action: "approve-user", user_id: client.user_id },
      });

      if (error) {
        toast({ title: "Erro ao liberar acesso", description: error.message, variant: "destructive" });
        return;
      }

      if (data?.error) {
        toast({ title: "Erro ao liberar acesso", description: data.error, variant: "destructive" });
        return;
      }

      toast({ title: "Acesso liberado!", description: `Email confirmado e perfil ativado para ${client.full_name}.` });
      fetchClients();
    } catch (err: any) {
      toast({ title: "Erro inesperado", description: err.message, variant: "destructive" });
    } finally {
      setReleasing(null);
    }
  };

  const renderStatusBadge = (status: string) => {
    const config = statusLabels[status] || { label: status, variant: "outline" as const };
    return <Badge variant={config.variant}>{config.label}</Badge>;
  };

  const needsRelease = (status: string) => status !== "active";

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Clientes</h1>
      </div>

      <Card className="bg-card border-border">
        <CardContent className="p-4 space-y-4">
          <div className="relative">
            <Search size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
            <Input
              placeholder="Pesquisar por nome ou telefone..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-10"
            />
          </div>

          {/* Desktop Table */}
          <div className="hidden md:block rounded-lg border border-border overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow className="border-border">
                  <TableHead>Nome</TableHead>
                  <TableHead>Telefone</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Cadastro</TableHead>
                  <TableHead className="text-right">Ações</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loading ? (
                  [1, 2, 3].map((i) => (
                    <TableRow key={i}>
                      <TableCell><Skeleton className="h-8 w-32" /></TableCell>
                      <TableCell><Skeleton className="h-4 w-24" /></TableCell>
                      <TableCell><Skeleton className="h-4 w-20" /></TableCell>
                      <TableCell><Skeleton className="h-4 w-20" /></TableCell>
                      <TableCell className="text-right"><Skeleton className="h-8 w-8 ml-auto" /></TableCell>
                    </TableRow>
                  ))
                ) : filteredClients.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={5} className="text-center py-8 text-muted-foreground">
                      Nenhum cliente encontrado.
                    </TableCell>
                  </TableRow>
                ) : (
                  filteredClients.map((client) => (
                    <TableRow key={client.id} className="border-border">
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center">
                            <User size={14} className="text-primary" />
                          </div>
                          <span className="font-medium">{client.full_name || "Sem nome"}</span>
                        </div>
                      </TableCell>
                      <TableCell>
                        {client.phone ? (
                          <span className="flex items-center gap-1.5 text-sm">
                            <Phone size={14} className="text-muted-foreground" />
                            {client.phone}
                          </span>
                        ) : (
                          <span className="text-muted-foreground text-sm">—</span>
                        )}
                      </TableCell>
                      <TableCell>{renderStatusBadge(client.status)}</TableCell>
                      <TableCell className="text-sm text-muted-foreground">
                        {new Date(client.created_at).toLocaleDateString("pt-BR")}
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex items-center gap-1 justify-end">
                          {needsRelease(client.status) && (
                            <Button
                              size="sm"
                              variant="outline"
                              className="gap-1.5 text-green-600 border-green-200 hover:bg-green-50 dark:text-green-400 dark:border-green-800 dark:hover:bg-green-950"
                              onClick={() => handleReleaseAccess(client)}
                              disabled={releasing === client.user_id}
                            >
                              <Mail size={14} />
                              <ShieldCheck size={14} />
                              {releasing === client.user_id ? "Liberando..." : "Liberar Acesso"}
                            </Button>
                          )}
                          <Button size="icon" variant="ghost" onClick={() => openEdit(client)}>
                            <Edit2 size={16} />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>

          {/* Mobile Cards */}
          <div className="md:hidden space-y-3">
            {loading ? (
              [1, 2, 3].map(i => (
                <div key={i} className="rounded-lg border border-border p-4 space-y-2">
                  <Skeleton className="h-5 w-32" />
                  <Skeleton className="h-4 w-24" />
                </div>
              ))
            ) : filteredClients.length === 0 ? (
              <div className="text-center py-8 text-muted-foreground">
                Nenhum cliente encontrado.
              </div>
            ) : (
              filteredClients.map((client) => (
                <div key={client.id} className="rounded-lg border border-border bg-card p-4">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center">
                        <User size={14} className="text-primary" />
                      </div>
                      <div>
                        <p className="font-medium text-sm">{client.full_name || "Sem nome"}</p>
                        <p className="text-xs text-muted-foreground">
                          {client.phone ? (
                            <span className="flex items-center gap-1">
                              <Phone size={12} /> {client.phone}
                            </span>
                          ) : "Sem telefone"}
                        </p>
                      </div>
                    </div>
                    <Button size="icon" variant="ghost" onClick={() => openEdit(client)}>
                      <Edit2 size={16} />
                    </Button>
                  </div>
                  <div className="flex items-center justify-between mt-3">
                    <div className="flex items-center gap-2">
                      {renderStatusBadge(client.status)}
                      <span className="text-xs text-muted-foreground">
                        {new Date(client.created_at).toLocaleDateString("pt-BR")}
                      </span>
                    </div>
                    {needsRelease(client.status) && (
                      <Button
                        size="sm"
                        variant="outline"
                        className="gap-1.5 text-green-600 border-green-200 hover:bg-green-50 dark:text-green-400 dark:border-green-800 dark:hover:bg-green-950"
                        onClick={() => handleReleaseAccess(client)}
                        disabled={releasing === client.user_id}
                      >
                        <Mail size={14} />
                        {releasing === client.user_id ? "..." : "Liberar"}
                      </Button>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>

          <p className="text-sm text-muted-foreground">
            Exibindo {filteredClients.length} resultado{filteredClients.length !== 1 ? "s" : ""}
          </p>
        </CardContent>
      </Card>

      {/* Edit Dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="bg-card border-border">
          <DialogHeader>
            <DialogTitle>{editingClient ? "Editar Cliente" : "Novo Cliente"}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label>Nome completo</Label>
              <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Nome do cliente" className="mt-1" />
            </div>
            <div>
              <Label>Telefone</Label>
              <Input value={phone} onChange={(e) => handlePhoneChange(e.target.value)} placeholder="(11) 99999-9999" className="mt-1" />
            </div>
            <div className="flex gap-2 justify-end">
              <Button variant="outline" onClick={() => setDialogOpen(false)}>Cancelar</Button>
              <Button onClick={handleSave}>
                Salvar
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default AdminClientsPage;
