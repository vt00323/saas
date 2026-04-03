import { useState, useEffect, useMemo, useRef } from "react";
import FeatureGate from "@/components/admin/FeatureGate";
import { supabase } from "@/integrations/supabase/client";
import { useTenant } from "@/contexts/TenantContext";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Search, Plus, Edit2, Trash2, Package, Save, X, Camera, ImageOff } from "lucide-react";

type Product = {
  id: string;
  name: string;
  price: number;
  stock: number;
  description: string | null;
  is_active: boolean;
  photo_url: string | null;
};

const ACCEPTED_TYPES = ["image/jpeg", "image/png", "image/webp"];
const MAX_SIZE = 5 * 1024 * 1024; // 5MB

const AdminProductsPage = () => {
  const { barbershopId } = useTenant();
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [mode, setMode] = useState<"list" | "form">("list");
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [name, setName] = useState("");
  const [price, setPrice] = useState("");
  const [stock, setStock] = useState("");
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { toast } = useToast();

  useEffect(() => { fetchProducts(); }, []);

  const fetchProducts = async () => {
    setLoading(true);
    if (!barbershopId) { setLoading(false); return; }
    const { data, error } = await supabase.from("products").select("*").eq("barbershop_id", barbershopId).order("name");
    if (error) toast({ title: "Erro", description: error.message, variant: "destructive" });
    setProducts(data || []);
    setLoading(false);
  };

  const filteredProducts = useMemo(() => {
    if (!search.trim()) return products;
    const q = search.toLowerCase();
    return products.filter(p => p.name.toLowerCase().includes(q));
  }, [products, search]);

  const openNew = () => {
    setEditingProduct(null);
    setName("");
    setPrice("");
    setStock("0");
    setPhotoFile(null);
    setPhotoPreview(null);
    setMode("form");
  };

  const openEdit = (p: Product) => {
    setEditingProduct(p);
    setName(p.name);
    setPrice(String(p.price));
    setStock(String(p.stock));
    setPhotoFile(null);
    setPhotoPreview(p.photo_url || null);
    setMode("form");
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!ACCEPTED_TYPES.includes(file.type)) {
      toast({ title: "Formato inválido", description: "Use JPG, PNG ou WebP", variant: "destructive" });
      return;
    }
    if (file.size > MAX_SIZE) {
      toast({ title: "Arquivo muito grande", description: "Máximo 5MB", variant: "destructive" });
      return;
    }
    setPhotoFile(file);
    setPhotoPreview(URL.createObjectURL(file));
  };

  const removePhoto = () => {
    setPhotoFile(null);
    setPhotoPreview(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const uploadPhoto = async (productId: string, file: File): Promise<string | null> => {
    const ext = file.name.split(".").pop() || "jpg";
    const path = `${productId}/${Date.now()}.${ext}`;
    const { error } = await supabase.storage.from("product-photos").upload(path, file, { upsert: true });
    if (error) {
      toast({ title: "Erro no upload", description: error.message, variant: "destructive" });
      return null;
    }
    const { data } = supabase.storage.from("product-photos").getPublicUrl(path);
    return data.publicUrl;
  };

  const handleSave = async () => {
    if (!name.trim()) {
      toast({ title: "Nome é obrigatório", variant: "destructive" });
      return;
    }
    setSaving(true);

    try {
      if (editingProduct) {
        let photoUrl = photoPreview;
        if (photoFile) {
          const url = await uploadPhoto(editingProduct.id, photoFile);
          if (url) photoUrl = url;
        }
        const payload = {
          name: name.trim(),
          price: Number(price) || 0,
          stock: Number(stock) || 0,
          photo_url: photoUrl || null,
        };
        const { error } = await supabase.from("products").update(payload).eq("id", editingProduct.id);
        if (error) { toast({ title: "Erro", description: error.message, variant: "destructive" }); return; }
        toast({ title: "Produto atualizado!" });
      } else {
      const insertPayload = {
          name: name.trim(),
          price: Number(price) || 0,
          stock: Number(stock) || 0,
          barbershop_id: barbershopId!,
        };
        const { data: newProduct, error } = await supabase.from("products").insert(insertPayload).select("id").single();
        if (error || !newProduct) { toast({ title: "Erro", description: error?.message, variant: "destructive" }); return; }

        if (photoFile) {
          const url = await uploadPhoto(newProduct.id, photoFile);
          if (url) {
            await supabase.from("products").update({ photo_url: url }).eq("id", newProduct.id);
          }
        }
        toast({ title: "Produto adicionado!" });
      }
      setMode("list");
      fetchProducts();
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    const { error } = await supabase.from("products").delete().eq("id", id);
    if (error) { toast({ title: "Erro", description: error.message, variant: "destructive" }); return; }
    toast({ title: "Produto removido!" });
    fetchProducts();
  };

  if (mode === "form") {
    return (
      <FeatureGate feature="products" planName="Pro">
      <div className="space-y-6">
        <Card className="bg-card border-border">
          <CardContent className="p-6 space-y-6">
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-bold">{editingProduct ? "Editar produto" : "Adicionar produto"}</h2>
              <Button size="icon" variant="ghost" onClick={handleSave} disabled={saving}>
                <Save size={20} />
              </Button>
            </div>

            {/* Photo upload */}
            <div className="flex flex-col items-center gap-3">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="hidden"
                onChange={handleFileChange}
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="w-28 h-28 rounded-xl border-2 border-dashed border-border bg-muted/50 flex items-center justify-center overflow-hidden hover:border-primary/50 transition-colors"
              >
                {photoPreview ? (
                  <img src={photoPreview} alt="Preview" className="w-full h-full object-cover" />
                ) : (
                  <Camera size={32} className="text-muted-foreground" />
                )}
              </button>
              <div className="flex gap-2">
                <Button type="button" size="sm" variant="outline" onClick={() => fileInputRef.current?.click()}>
                  {photoPreview ? "Trocar foto" : "Adicionar foto"}
                </Button>
                {photoPreview && (
                  <Button type="button" size="sm" variant="ghost" className="text-destructive" onClick={removePhoto}>
                    <ImageOff size={14} className="mr-1" /> Remover
                  </Button>
                )}
              </div>
            </div>

            <div className="space-y-4">
              <div>
                <Label className="italic text-muted-foreground">Nome:</Label>
                <Input value={name} onChange={(e) => setName(e.target.value)} className="mt-1" />
              </div>

              <div>
                <Label className="italic text-muted-foreground">Preço:</Label>
                <Input type="number" step="0.01" value={price} onChange={(e) => setPrice(e.target.value)} placeholder="R$ 0,00" className="mt-1" />
              </div>

              <div>
                <Label className="italic text-muted-foreground">Estoque:</Label>
                <Input type="number" value={stock} onChange={(e) => setStock(e.target.value)} placeholder="0" className="mt-1" />
              </div>
            </div>

            <div className="flex gap-3 justify-center pt-2">
              <Button variant="outline" onClick={() => setMode("list")} className="gap-2">
                <X size={16} /> VOLTAR
              </Button>
              <Button onClick={handleSave} disabled={saving} className="gap-2 bg-primary text-primary-foreground hover:bg-primary/90">
                <Save size={16} /> {saving ? "SALVANDO..." : "SALVAR"}
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
      </FeatureGate>
    );
  }

  return (
    <FeatureGate feature="products" planName="Pro">
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Produtos</h1>
        <Button onClick={openNew} className="bg-primary text-primary-foreground hover:bg-primary/90">
          <Plus size={16} className="mr-1" /> Adicionar
        </Button>
      </div>

      <Card className="bg-card border-border">
        <CardContent className="p-4 space-y-4">
          <div className="relative">
            <Search size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
            <Input placeholder="Pesquisar produto..." value={search} onChange={(e) => setSearch(e.target.value)} className="pl-10" />
          </div>

          <div className="rounded-lg border border-border overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow className="border-border">
                  <TableHead>Nome</TableHead>
                  <TableHead>Preço</TableHead>
                  <TableHead>Estoque</TableHead>
                  <TableHead className="text-right">Ações</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loading ? (
                  <TableRow><TableCell colSpan={4} className="text-center py-8 text-muted-foreground">Carregando...</TableCell></TableRow>
                ) : filteredProducts.length === 0 ? (
                  <TableRow><TableCell colSpan={4} className="text-center py-8 text-muted-foreground">Nenhum produto encontrado.</TableCell></TableRow>
                ) : (
                  filteredProducts.map((p) => (
                    <TableRow key={p.id} className="border-border">
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <div className="w-8 h-8 shrink-0 rounded-full bg-primary/10 flex items-center justify-center overflow-hidden">
                            {p.photo_url ? (
                              <img src={p.photo_url} alt={p.name} className="w-full h-full object-cover" />
                            ) : (
                              <Package size={14} className="text-primary" />
                            )}
                          </div>
                          <span className="font-medium">{p.name}</span>
                        </div>
                      </TableCell>
                      <TableCell className="font-medium">R$ {Number(p.price).toFixed(2)}</TableCell>
                      <TableCell>
                        <span className={p.stock <= 0 ? "text-destructive font-semibold" : ""}>{p.stock}</span>
                      </TableCell>
                      <TableCell className="text-right">
                        <Button size="icon" variant="ghost" onClick={() => openEdit(p)}><Edit2 size={16} /></Button>
                        <Button size="icon" variant="ghost" className="text-destructive" onClick={() => handleDelete(p.id)}><Trash2 size={16} /></Button>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
          <p className="text-sm text-muted-foreground">Exibindo {filteredProducts.length} resultado{filteredProducts.length !== 1 ? "s" : ""}</p>
        </CardContent>
      </Card>
    </div>
    </FeatureGate>
  );
};

export default AdminProductsPage;
