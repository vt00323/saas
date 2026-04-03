import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Plus, Trash2, Save, Tag, Link2, Loader2 } from "lucide-react";
import { toast } from "sonner";

type Category = { id: string; nome: string; descricao: string | null };
type Plan = { id: string; name: string; price: number; is_active: boolean };
type PlanCategory = { plan_id: string; category_id: string };

const OwnerCategoriesPage = () => {
  const [categories, setCategories] = useState<Category[]>([]);
  const [plans, setPlans] = useState<Plan[]>([]);
  const [planCategories, setPlanCategories] = useState<PlanCategory[]>([]);
  const [loading, setLoading] = useState(true);

  // New category form
  const [newNome, setNewNome] = useState("");
  const [newDescricao, setNewDescricao] = useState("");
  const [creating, setCreating] = useState(false);

  // Edit
  const [editId, setEditId] = useState<string | null>(null);
  const [editNome, setEditNome] = useState("");
  const [editDescricao, setEditDescricao] = useState("");
  const [saving, setSaving] = useState(false);

  // Link saving
  const [linkSaving, setLinkSaving] = useState(false);

  const fetchAll = async () => {
    setLoading(true);
    const [catRes, planRes, linkRes] = await Promise.all([
      supabase.from("categories").select("*").order("nome"),
      supabase.from("plans").select("id, name, price, is_active").order("price"),
      supabase.from("plan_categories").select("plan_id, category_id"),
    ]);
    setCategories((catRes.data as Category[]) || []);
    setPlans((planRes.data as Plan[]) || []);
    setPlanCategories((linkRes.data as PlanCategory[]) || []);
    setLoading(false);
  };

  useEffect(() => { fetchAll(); }, []);

  const createCategory = async () => {
    if (!newNome.trim()) { toast.error("Nome é obrigatório"); return; }
    setCreating(true);
    const { error } = await supabase.from("categories").insert({ nome: newNome.trim(), descricao: newDescricao.trim() || null });
    if (error) { toast.error("Erro ao criar: " + error.message); }
    else { toast.success("Categoria criada!"); setNewNome(""); setNewDescricao(""); await fetchAll(); }
    setCreating(false);
  };

  const updateCategory = async () => {
    if (!editId || !editNome.trim()) return;
    setSaving(true);
    const { error } = await supabase.from("categories").update({ nome: editNome.trim(), descricao: editDescricao.trim() || null }).eq("id", editId);
    if (error) toast.error("Erro: " + error.message);
    else { toast.success("Categoria atualizada!"); setEditId(null); await fetchAll(); }
    setSaving(false);
  };

  const deleteCategory = async (id: string) => {
    if (!confirm("Excluir esta categoria?")) return;
    const { error } = await supabase.from("categories").delete().eq("id", id);
    if (error) toast.error("Erro: " + error.message);
    else { toast.success("Categoria excluída"); await fetchAll(); }
  };

  const startEdit = (cat: Category) => {
    setEditId(cat.id);
    setEditNome(cat.nome);
    setEditDescricao(cat.descricao || "");
  };

  // Toggle plan-category link
  const toggleLink = (planId: string, categoryId: string) => {
    const exists = planCategories.some(pc => pc.plan_id === planId && pc.category_id === categoryId);
    if (exists) {
      setPlanCategories(prev => prev.filter(pc => !(pc.plan_id === planId && pc.category_id === categoryId)));
    } else {
      setPlanCategories(prev => [...prev, { plan_id: planId, category_id: categoryId }]);
    }
  };

  const saveLinks = async () => {
    setLinkSaving(true);
    // Delete all existing links and re-insert
    const { error: delError } = await supabase.from("plan_categories").delete().neq("id", "00000000-0000-0000-0000-000000000000");
    if (delError) { toast.error("Erro ao limpar vínculos: " + delError.message); setLinkSaving(false); return; }

    if (planCategories.length > 0) {
      const rows = planCategories.map(pc => ({ plan_id: pc.plan_id, category_id: pc.category_id }));
      const { error: insError } = await supabase.from("plan_categories").insert(rows);
      if (insError) { toast.error("Erro ao salvar vínculos: " + insError.message); setLinkSaving(false); return; }
    }
    toast.success("Vínculos salvos com sucesso!");
    setLinkSaving(false);
  };

  if (loading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-10 w-64" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Categorias & Permissões</h1>
        <p className="text-muted-foreground text-sm">Gerencie as categorias (funcionalidades) e vincule-as aos planos.</p>
      </div>

      <Tabs defaultValue="categories">
        <TabsList>
          <TabsTrigger value="categories" className="gap-2"><Tag className="h-4 w-4" /> Categorias</TabsTrigger>
          <TabsTrigger value="links" className="gap-2"><Link2 className="h-4 w-4" /> Plano × Categoria</TabsTrigger>
        </TabsList>

        {/* ===== TAB: Categories CRUD ===== */}
        <TabsContent value="categories" className="space-y-4 mt-4">
          {/* Create form */}
          <Card>
            <CardHeader><CardTitle className="text-base">Nova Categoria</CardTitle></CardHeader>
            <CardContent className="space-y-3">
              <div>
                <Label>Nome</Label>
                <Input value={newNome} onChange={e => setNewNome(e.target.value)} placeholder="Ex: Relatórios, WhatsApp, Galeria" />
              </div>
              <div>
                <Label>Descrição (opcional)</Label>
                <Textarea value={newDescricao} onChange={e => setNewDescricao(e.target.value)} placeholder="Descrição da funcionalidade..." rows={2} />
              </div>
              <Button onClick={createCategory} disabled={creating} className="gap-2">
                {creating ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
                Criar Categoria
              </Button>
            </CardContent>
          </Card>

          {/* List */}
          {categories.length === 0 ? (
            <Card><CardContent className="py-8 text-center text-muted-foreground">Nenhuma categoria cadastrada.</CardContent></Card>
          ) : (
            <div className="space-y-2">
              {categories.map(cat => (
                <Card key={cat.id}>
                  <CardContent className="py-3 flex items-center justify-between gap-3">
                    {editId === cat.id ? (
                      <div className="flex-1 space-y-2">
                        <Input value={editNome} onChange={e => setEditNome(e.target.value)} />
                        <Textarea value={editDescricao} onChange={e => setEditDescricao(e.target.value)} rows={2} />
                        <div className="flex gap-2">
                          <Button size="sm" onClick={updateCategory} disabled={saving} className="gap-1">
                            {saving ? <Loader2 className="h-3 w-3 animate-spin" /> : <Save className="h-3 w-3" />} Salvar
                          </Button>
                          <Button size="sm" variant="ghost" onClick={() => setEditId(null)}>Cancelar</Button>
                        </div>
                      </div>
                    ) : (
                      <>
                        <div className="flex-1 min-w-0">
                          <p className="font-medium">{cat.nome}</p>
                          {cat.descricao && <p className="text-xs text-muted-foreground truncate">{cat.descricao}</p>}
                        </div>
                        <div className="flex gap-1 shrink-0">
                          <Button size="sm" variant="ghost" onClick={() => startEdit(cat)}>Editar</Button>
                          <Button size="sm" variant="ghost" className="text-destructive" onClick={() => deleteCategory(cat.id)}>
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </>
                    )}
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </TabsContent>

        {/* ===== TAB: Plan × Category matrix ===== */}
        <TabsContent value="links" className="mt-4 space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Vincular Categorias aos Planos</CardTitle>
            </CardHeader>
            <CardContent>
              {categories.length === 0 || plans.length === 0 ? (
                <p className="text-muted-foreground text-sm">Crie pelo menos uma categoria e um plano para configurar vínculos.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b">
                        <th className="text-left py-2 pr-4 font-medium text-muted-foreground">Categoria</th>
                        {plans.map(p => (
                          <th key={p.id} className="text-center py-2 px-3 font-medium">
                            <div>{p.name}</div>
                            <Badge variant={p.is_active ? "default" : "secondary"} className="text-[10px] mt-0.5">
                              R$ {p.price.toFixed(2)}
                            </Badge>
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {categories.map(cat => (
                        <tr key={cat.id} className="border-b last:border-0">
                          <td className="py-3 pr-4 font-medium">{cat.nome}</td>
                          {plans.map(p => {
                            const checked = planCategories.some(pc => pc.plan_id === p.id && pc.category_id === cat.id);
                            return (
                              <td key={p.id} className="text-center py-3 px-3">
                                <Checkbox
                                  checked={checked}
                                  onCheckedChange={() => toggleLink(p.id, cat.id)}
                                />
                              </td>
                            );
                          })}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
              <div className="mt-4">
                <Button onClick={saveLinks} disabled={linkSaving} className="gap-2">
                  {linkSaving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                  Salvar Vínculos
                </Button>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
};

export default OwnerCategoriesPage;
