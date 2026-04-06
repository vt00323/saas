import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from "@/components/ui/dialog";
import { Ticket, Plus, Trash2, Copy, Check } from "lucide-react";
import { toast } from "sonner";
import { format } from "date-fns";

interface CouponForm {
  code: string;
  description: string;
  discount_type: "percentage" | "fixed";
  discount_value: number;
  max_uses: number | null;
  plan_id: string | null;
  valid_from: string;
  valid_until: string;
}

const emptyForm: CouponForm = {
  code: "",
  description: "",
  discount_type: "percentage",
  discount_value: 10,
  max_uses: null,
  plan_id: null,
  valid_from: "",
  valid_until: "",
};

const OwnerCouponsPage = () => {
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState<CouponForm>(emptyForm);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const { data: coupons, isLoading } = useQuery({
    queryKey: ["owner-coupons"],
    queryFn: async () => {
      const { data } = await supabase
        .from("coupons")
        .select("*, plans(name)")
        .order("created_at", { ascending: false });
      return data || [];
    },
  });

  const { data: plans } = useQuery({
    queryKey: ["owner-plans-list"],
    queryFn: async () => {
      const { data } = await supabase.from("plans").select("id, name").eq("is_active", true);
      return data || [];
    },
  });

  const createMutation = useMutation({
    mutationFn: async (f: CouponForm) => {
      const { error } = await supabase.from("coupons").insert({
        code: f.code.toUpperCase().trim(),
        description: f.description || null,
        discount_type: f.discount_type,
        discount_value: f.discount_value,
        max_uses: f.max_uses,
        plan_id: f.plan_id || null,
        valid_from: f.valid_from || null,
        valid_until: f.valid_until || null,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Cupom criado!");
      qc.invalidateQueries({ queryKey: ["owner-coupons"] });
      setOpen(false);
      setForm(emptyForm);
    },
    onError: (e: any) => toast.error(e.message || "Erro ao criar cupom"),
  });

  const toggleMutation = useMutation({
    mutationFn: async ({ id, active }: { id: string; active: boolean }) => {
      const { error } = await supabase.from("coupons").update({ is_active: active }).eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["owner-coupons"] }),
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("coupons").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Cupom removido");
      qc.invalidateQueries({ queryKey: ["owner-coupons"] });
    },
  });

  const copyCode = (code: string, id: string) => {
    navigator.clipboard.writeText(code);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  if (isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-8 w-48" />
        {[1, 2, 3].map((i) => <Skeleton key={i} className="h-20" />)}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Ticket className="h-5 w-5 text-primary" />
          <h1 className="text-2xl font-bold">Cupons de Desconto</h1>
        </div>
        <Button onClick={() => { setForm(emptyForm); setOpen(true); }}>
          <Plus className="h-4 w-4 mr-2" /> Novo Cupom
        </Button>
      </div>

      {(!coupons || coupons.length === 0) ? (
        <Card>
          <CardContent className="py-12 text-center text-muted-foreground">
            Nenhum cupom cadastrado ainda.
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-3">
          {coupons.map((c: any) => (
            <Card key={c.id} className="hover:border-primary/30 transition-colors">
              <CardContent className="p-4 flex items-center justify-between gap-4">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-1">
                    <span className="font-mono font-bold text-lg">{c.code}</span>
                    <button onClick={() => copyCode(c.code, c.id)} className="text-muted-foreground hover:text-foreground">
                      {copiedId === c.id ? <Check className="h-3.5 w-3.5 text-emerald-500" /> : <Copy className="h-3.5 w-3.5" />}
                    </button>
                    <Badge variant={c.is_active ? "default" : "secondary"}>
                      {c.is_active ? "Ativo" : "Inativo"}
                    </Badge>
                    {(c.plans as any)?.name && (
                      <Badge variant="outline">{(c.plans as any).name}</Badge>
                    )}
                  </div>
                  <p className="text-sm text-muted-foreground">
                    {c.discount_type === "percentage" ? `${c.discount_value}% de desconto` : `R$ ${Number(c.discount_value).toFixed(2)} de desconto`}
                    {c.max_uses != null && ` · ${c.current_uses}/${c.max_uses} usos`}
                    {c.valid_until && ` · Até ${format(new Date(c.valid_until), "dd/MM/yyyy")}`}
                  </p>
                  {c.description && <p className="text-xs text-muted-foreground mt-0.5">{c.description}</p>}
                </div>
                <div className="flex items-center gap-2">
                  <Switch
                    checked={c.is_active}
                    onCheckedChange={(v) => toggleMutation.mutate({ id: c.id, active: v })}
                  />
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => { if (confirm("Remover cupom?")) deleteMutation.mutate(c.id); }}
                  >
                    <Trash2 className="h-4 w-4 text-destructive" />
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Create Dialog */}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Novo Cupom</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label>Código</Label>
              <Input
                value={form.code}
                onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })}
                placeholder="EX: DESCONTO10"
                className="font-mono"
              />
            </div>
            <div>
              <Label>Descrição (opcional)</Label>
              <Input
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                placeholder="Campanha de lançamento"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>Tipo</Label>
                <Select value={form.discount_type} onValueChange={(v: "percentage" | "fixed") => setForm({ ...form, discount_type: v })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="percentage">Percentual (%)</SelectItem>
                    <SelectItem value="fixed">Valor Fixo (R$)</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>Valor</Label>
                <Input
                  type="number"
                  min={0}
                  value={form.discount_value}
                  onChange={(e) => setForm({ ...form, discount_value: Number(e.target.value) })}
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>Máx. Usos (vazio = ilimitado)</Label>
                <Input
                  type="number"
                  min={1}
                  value={form.max_uses ?? ""}
                  onChange={(e) => setForm({ ...form, max_uses: e.target.value ? Number(e.target.value) : null })}
                />
              </div>
              <div>
                <Label>Plano (opcional)</Label>
                <Select value={form.plan_id || "all"} onValueChange={(v) => setForm({ ...form, plan_id: v === "all" ? null : v })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Todos os planos</SelectItem>
                    {(plans || []).map((p: any) => (
                      <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>Válido de</Label>
                <Input type="date" value={form.valid_from} onChange={(e) => setForm({ ...form, valid_from: e.target.value })} />
              </div>
              <div>
                <Label>Válido até</Label>
                <Input type="date" value={form.valid_until} onChange={(e) => setForm({ ...form, valid_until: e.target.value })} />
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>Cancelar</Button>
            <Button
              onClick={() => createMutation.mutate(form)}
              disabled={!form.code.trim() || form.discount_value <= 0 || createMutation.isPending}
            >
              Criar Cupom
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default OwnerCouponsPage;
