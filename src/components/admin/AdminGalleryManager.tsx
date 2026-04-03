import { useState, useEffect, useCallback, useRef } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import { Camera, Upload, X, Loader2, Trash2, Edit, Eye, EyeOff, Star, ChevronUp, ChevronDown, ImageIcon } from "lucide-react";
import { Badge } from "@/components/ui/badge";

const CATEGORIES = ["Degradê", "Social", "Barba", "Freestyle", "Coloração", "Outro"];

type BarberOption = { id: string; name: string };
type ServiceOption = { id: string; name: string };
type GalleryPhoto = {
  id: string;
  photo_url: string;
  caption: string | null;
  cut_name: string | null;
  barber_id: string | null;
  service_id: string | null;
  before_image_url: string | null;
  after_image_url: string | null;
  category: string | null;
  description: string | null;
  tags: string[];
  is_featured: boolean;
  is_before_after: boolean;
  is_barber_cover: boolean;
  is_active: boolean;
  order_index: number;
  barber_name?: string;
  service_name?: string;
};

interface AdminGalleryManagerProps {
  barbershopId: string;
}

// Compress image via canvas
const compressImage = (file: File, maxSize = 1200, quality = 0.8): Promise<Blob> => {
  return new Promise((resolve) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      URL.revokeObjectURL(url);
      let w = img.width, h = img.height;
      if (w > maxSize || h > maxSize) {
        if (w > h) { h = Math.round(h * maxSize / w); w = maxSize; }
        else { w = Math.round(w * maxSize / h); h = maxSize; }
      }
      // Crop to 1:1
      const side = Math.min(w, h);
      const sx = (img.width - (img.width * side / w)) / 2;
      const sy = (img.height - (img.height * side / h)) / 2;
      const sSize = Math.min(img.width, img.height);

      const canvas = document.createElement("canvas");
      canvas.width = side;
      canvas.height = side;
      const ctx = canvas.getContext("2d")!;
      ctx.drawImage(img, (img.width - sSize) / 2, (img.height - sSize) / 2, sSize, sSize, 0, 0, side, side);
      canvas.toBlob((blob) => resolve(blob || file), "image/jpeg", quality);
    };
    img.src = url;
  });
};

const AdminGalleryManager = ({ barbershopId }: AdminGalleryManagerProps) => {
  const { toast } = useToast();
  const [photos, setPhotos] = useState<GalleryPhoto[]>([]);
  const [barbers, setBarbers] = useState<BarberOption[]>([]);
  const [services, setServices] = useState<ServiceOption[]>([]);
  const [uploading, setUploading] = useState(false);
  const [filterBarber, setFilterBarber] = useState("all");
  const [filterCategory, setFilterCategory] = useState("all");
  const [filterFeatured, setFilterFeatured] = useState(false);

  // Upload form state
  const [uploadBarberId, setUploadBarberId] = useState("");
  const [uploadServiceId, setUploadServiceId] = useState("none");
  const [uploadCategory, setUploadCategory] = useState("none");
  const [uploadDescription, setUploadDescription] = useState("");
  const [uploadTags, setUploadTags] = useState("");
  const [uploadFeatured, setUploadFeatured] = useState(false);
  const [uploadBeforeAfter, setUploadBeforeAfter] = useState(false);
  const [uploadBarberCover, setUploadBarberCover] = useState(false);
  const [previewFiles, setPreviewFiles] = useState<File[]>([]);
  const [beforeFile, setBeforeFile] = useState<File | null>(null);
  const [afterFile, setAfterFile] = useState<File | null>(null);
  const [uploadCutName, setUploadCutName] = useState("");
  const [dragOver, setDragOver] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const beforeInputRef = useRef<HTMLInputElement>(null);
  const afterInputRef = useRef<HTMLInputElement>(null);

  // Edit dialog
  const [editPhoto, setEditPhoto] = useState<GalleryPhoto | null>(null);
  const [editCategory, setEditCategory] = useState("none");
  const [editDescription, setEditDescription] = useState("");
  const [editTags, setEditTags] = useState("");
  const [editFeatured, setEditFeatured] = useState(false);
  const [editBarberCover, setEditBarberCover] = useState(false);
  const [editBarberId, setEditBarberId] = useState("none");
  const [editServiceId, setEditServiceId] = useState("none");
  const [editCutName, setEditCutName] = useState("");
  const [savingEdit, setSavingEdit] = useState(false);

  const fetchData = useCallback(async () => {
    const [photosRes, barbersRes, servicesRes] = await Promise.all([
      supabase.from("gallery_photos").select("*").eq("barbershop_id", barbershopId).order("order_index").order("created_at", { ascending: false }),
      supabase.from("barbers").select("id, name").eq("barbershop_id", barbershopId).eq("is_active", true),
      supabase.from("services").select("id, name").eq("barbershop_id", barbershopId).eq("is_active", true),
    ]);
    if (barbersRes.data) setBarbers(barbersRes.data);
    if (servicesRes.data) setServices(servicesRes.data);
    if (photosRes.data) {
      const barberMap = Object.fromEntries((barbersRes.data || []).map(b => [b.id, b.name]));
      const serviceMap = Object.fromEntries((servicesRes.data || []).map(s => [s.id, s.name]));
      setPhotos((photosRes.data as any[]).map(p => ({
        ...p,
        tags: p.tags || [],
        barber_name: p.barber_id ? barberMap[p.barber_id] : undefined,
        service_name: p.service_id ? serviceMap[p.service_id] : undefined,
      })));
    }
  }, [barbershopId]);

  useEffect(() => { fetchData(); }, [fetchData]);

  const uploadFile = async (file: File): Promise<string | null> => {
    const compressed = await compressImage(file);
    const fileName = `${barbershopId}/${crypto.randomUUID()}.jpg`;
    const { error } = await supabase.storage.from("gallery-photos").upload(fileName, compressed, { contentType: "image/jpeg" });
    if (error) return null;
    const { data } = supabase.storage.from("gallery-photos").getPublicUrl(fileName);
    return data.publicUrl;
  };

  const handleUpload = async () => {
    if (!uploadBarberId || uploadBarberId === "none") {
      toast({ title: "Selecione um profissional", variant: "destructive" });
      return;
    }

    if (uploadBeforeAfter) {
      if (!beforeFile || !afterFile) {
        toast({ title: "Selecione as imagens de Antes e Depois", variant: "destructive" });
        return;
      }
    } else if (previewFiles.length === 0) {
      toast({ title: "Selecione ao menos uma foto", variant: "destructive" });
      return;
    }

    setUploading(true);
    const tagsArr = uploadTags.split(",").map(t => t.trim()).filter(Boolean);
    const maxOrder = photos.length > 0 ? Math.max(...photos.map(p => p.order_index)) + 1 : 0;

    if (uploadBeforeAfter && beforeFile && afterFile) {
      const [beforeUrl, afterUrl] = await Promise.all([uploadFile(beforeFile), uploadFile(afterFile)]);
      if (beforeUrl && afterUrl) {
        await supabase.from("gallery_photos").insert({
          barbershop_id: barbershopId,
          barber_id: uploadBarberId,
          photo_url: afterUrl,
          before_image_url: beforeUrl,
          after_image_url: afterUrl,
          service_id: uploadServiceId !== "none" ? uploadServiceId : null,
          category: uploadCategory !== "none" ? uploadCategory : null,
          description: uploadDescription || null,
          tags: tagsArr,
          is_featured: uploadFeatured,
          is_before_after: true,
          is_barber_cover: uploadBarberCover,
          cut_name: uploadCutName || null,
          order_index: maxOrder,
        } as any);
      }
    } else {
      for (let i = 0; i < previewFiles.length; i++) {
        const file = previewFiles[i];
        if (file.size > 5 * 1024 * 1024) continue;
        const url = await uploadFile(file);
        if (!url) continue;
        await supabase.from("gallery_photos").insert({
          barbershop_id: barbershopId,
          barber_id: uploadBarberId,
          photo_url: url,
          service_id: uploadServiceId !== "none" ? uploadServiceId : null,
          category: uploadCategory !== "none" ? uploadCategory : null,
          description: uploadDescription || null,
          tags: tagsArr,
          is_featured: uploadFeatured,
          is_before_after: false,
          is_barber_cover: uploadBarberCover,
          cut_name: uploadCutName || null,
          order_index: maxOrder + i,
        } as any);
      }
    }

    // Reset
    setPreviewFiles([]);
    setBeforeFile(null);
    setAfterFile(null);
    setUploadDescription("");
    setUploadTags("");
    setUploadFeatured(false);
    setUploadBeforeAfter(false);
    setUploadBarberCover(false);
    setUploadCategory("none");
    setUploadServiceId("none");
    setUploadCutName("");
    setUploading(false);
    if (fileInputRef.current) fileInputRef.current.value = "";
    fetchData();
    toast({ title: "Fotos adicionadas!" });
  };

  const handleDelete = async (photo: GalleryPhoto) => {
    const path = photo.photo_url.split("/gallery-photos/")[1];
    if (path) await supabase.storage.from("gallery-photos").remove([decodeURIComponent(path)]);
    if (photo.before_image_url) {
      const bp = photo.before_image_url.split("/gallery-photos/")[1];
      if (bp) await supabase.storage.from("gallery-photos").remove([decodeURIComponent(bp)]);
    }
    if (photo.after_image_url) {
      const ap = photo.after_image_url.split("/gallery-photos/")[1];
      if (ap) await supabase.storage.from("gallery-photos").remove([decodeURIComponent(ap)]);
    }
    await supabase.from("gallery_photos").delete().eq("id", photo.id);
    setPhotos(prev => prev.filter(p => p.id !== photo.id));
    toast({ title: "Foto removida" });
  };

  const toggleActive = async (photo: GalleryPhoto) => {
    await supabase.from("gallery_photos").update({ is_active: !photo.is_active } as any).eq("id", photo.id);
    setPhotos(prev => prev.map(p => p.id === photo.id ? { ...p, is_active: !p.is_active } : p));
  };

  const moveOrder = async (photo: GalleryPhoto, dir: "up" | "down") => {
    const idx = photos.findIndex(p => p.id === photo.id);
    const swapIdx = dir === "up" ? idx - 1 : idx + 1;
    if (swapIdx < 0 || swapIdx >= photos.length) return;
    const other = photos[swapIdx];
    await Promise.all([
      supabase.from("gallery_photos").update({ order_index: other.order_index } as any).eq("id", photo.id),
      supabase.from("gallery_photos").update({ order_index: photo.order_index } as any).eq("id", other.id),
    ]);
    fetchData();
  };

  const openEdit = (photo: GalleryPhoto) => {
    setEditPhoto(photo);
    setEditCategory(photo.category || "none");
    setEditDescription(photo.description || "");
    setEditTags((photo.tags || []).join(", "));
    setEditFeatured(photo.is_featured);
    setEditBarberCover(photo.is_barber_cover);
    setEditBarberId(photo.barber_id || "none");
    setEditServiceId(photo.service_id || "none");
    setEditCutName(photo.cut_name || "");
  };

  const saveEdit = async () => {
    if (!editPhoto) return;
    setSavingEdit(true);
    const tagsArr = editTags.split(",").map(t => t.trim()).filter(Boolean);
    await supabase.from("gallery_photos").update({
      barber_id: editBarberId !== "none" ? editBarberId : null,
      service_id: editServiceId !== "none" ? editServiceId : null,
      category: editCategory !== "none" ? editCategory : null,
      description: editDescription || null,
      tags: tagsArr,
      is_featured: editFeatured,
      is_barber_cover: editBarberCover,
      cut_name: editCutName || null,
    } as any).eq("id", editPhoto.id);
    setSavingEdit(false);
    setEditPhoto(null);
    fetchData();
    toast({ title: "Foto atualizada!" });
  };

  const handleFilesSelect = (files: FileList | null) => {
    if (!files) return;
    const valid = Array.from(files).filter(f => ["image/jpeg", "image/png", "image/webp"].includes(f.type) && f.size <= 5 * 1024 * 1024);
    setPreviewFiles(prev => [...prev, ...valid]);
  };

  // Filtered photos
  const filtered = photos.filter(p => {
    if (filterBarber !== "all" && p.barber_id !== filterBarber) return false;
    if (filterCategory !== "all" && p.category !== filterCategory) return false;
    if (filterFeatured && !p.is_featured) return false;
    return true;
  });

  return (
    <section className="bg-card border border-border rounded-xl p-6 space-y-6">
      <h2 className="text-lg font-bold flex items-center gap-2">
        <Camera size={20} className="text-primary" /> Galeria de Fotos
      </h2>
      <p className="text-sm text-muted-foreground">Gerencie as fotos dos trabalhos. Elas aparecerão na página pública da barbearia.</p>

      {/* Upload Section */}
      <div className="space-y-4 border border-border rounded-lg p-4 bg-secondary/20">
        <h3 className="font-semibold text-sm">Adicionar Fotos</h3>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <Label>Profissional *</Label>
            <Select value={uploadBarberId} onValueChange={setUploadBarberId}>
              <SelectTrigger className="mt-1"><SelectValue placeholder="Selecione..." /></SelectTrigger>
              <SelectContent>
                {barbers.map(b => <SelectItem key={b.id} value={b.id}>{b.name}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label>Serviço (opcional)</Label>
            <Select value={uploadServiceId} onValueChange={setUploadServiceId}>
              <SelectTrigger className="mt-1"><SelectValue placeholder="Nenhum" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="none">Nenhum</SelectItem>
                {services.map(s => <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label>Categoria</Label>
            <Select value={uploadCategory} onValueChange={setUploadCategory}>
              <SelectTrigger className="mt-1"><SelectValue placeholder="Nenhuma" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="none">Nenhuma</SelectItem>
                {CATEGORIES.map(c => <SelectItem key={c} value={c}>{c}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label>Tags (separadas por vírgula)</Label>
            <Input value={uploadTags} onChange={e => setUploadTags(e.target.value)} placeholder="fade, razor, clean" className="mt-1" />
          </div>
        </div>

        <div>
          <Label>Nome do corte</Label>
          <Input value={uploadCutName} onChange={e => setUploadCutName(e.target.value)} placeholder="Ex: Degradê baixo navalhado, Social clássico" maxLength={80} className="mt-1" />
        </div>

        <div>
          <Label>Descrição curta</Label>
          <Textarea value={uploadDescription} onChange={e => setUploadDescription(e.target.value)} placeholder="Degradê com riscos laterais..." className="mt-1" rows={2} />
        </div>

        <div className="flex flex-wrap gap-4">
          <label className="flex items-center gap-2 text-sm cursor-pointer">
            <Checkbox checked={uploadFeatured} onCheckedChange={(c) => setUploadFeatured(!!c)} />
            <Star size={14} /> Destaque
          </label>
          <label className="flex items-center gap-2 text-sm cursor-pointer">
            <Checkbox checked={uploadBeforeAfter} onCheckedChange={(c) => setUploadBeforeAfter(!!c)} />
            <ImageIcon size={14} /> Antes/Depois
          </label>
          <label className="flex items-center gap-2 text-sm cursor-pointer">
            <Checkbox checked={uploadBarberCover} onCheckedChange={(c) => setUploadBarberCover(!!c)} />
            Foto capa do barbeiro
          </label>
        </div>

        {/* File dropzone or before/after inputs */}
        {uploadBeforeAfter ? (
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label className="text-xs">Imagem ANTES</Label>
              <div
                className="mt-1 border-2 border-dashed border-border rounded-lg p-4 text-center cursor-pointer hover:border-primary/50 transition-colors"
                onClick={() => beforeInputRef.current?.click()}
              >
                {beforeFile ? (
                  <img src={URL.createObjectURL(beforeFile)} alt="Antes" className="w-full aspect-square object-cover rounded" />
                ) : (
                  <p className="text-xs text-muted-foreground">Clique para selecionar</p>
                )}
              </div>
              <input ref={beforeInputRef} type="file" accept="image/*" className="hidden" onChange={e => e.target.files?.[0] && setBeforeFile(e.target.files[0])} />
            </div>
            <div>
              <Label className="text-xs">Imagem DEPOIS</Label>
              <div
                className="mt-1 border-2 border-dashed border-border rounded-lg p-4 text-center cursor-pointer hover:border-primary/50 transition-colors"
                onClick={() => afterInputRef.current?.click()}
              >
                {afterFile ? (
                  <img src={URL.createObjectURL(afterFile)} alt="Depois" className="w-full aspect-square object-cover rounded" />
                ) : (
                  <p className="text-xs text-muted-foreground">Clique para selecionar</p>
                )}
              </div>
              <input ref={afterInputRef} type="file" accept="image/*" className="hidden" onChange={e => e.target.files?.[0] && setAfterFile(e.target.files[0])} />
            </div>
          </div>
        ) : (
          <div
            className={`border-2 border-dashed rounded-lg p-6 text-center cursor-pointer transition-colors ${dragOver ? "border-primary bg-primary/5" : "border-border hover:border-primary/50"}`}
            onClick={() => fileInputRef.current?.click()}
            onDragOver={e => { e.preventDefault(); setDragOver(true); }}
            onDragLeave={() => setDragOver(false)}
            onDrop={e => { e.preventDefault(); setDragOver(false); handleFilesSelect(e.dataTransfer.files); }}
          >
            <Upload size={24} className="mx-auto text-muted-foreground mb-2" />
            <p className="text-sm text-muted-foreground">Arraste fotos aqui ou clique para selecionar</p>
            <p className="text-xs text-muted-foreground mt-1">JPG, PNG ou WebP • Máx 5MB • Recorte 1:1 automático</p>
            <input ref={fileInputRef} type="file" accept="image/jpeg,image/png,image/webp" multiple className="hidden" onChange={e => handleFilesSelect(e.target.files)} />
          </div>
        )}

        {/* Previews */}
        {previewFiles.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {previewFiles.map((f, i) => (
              <div key={i} className="relative w-16 h-16 rounded-lg overflow-hidden border border-border">
                <img src={URL.createObjectURL(f)} alt="" className="w-full h-full object-cover" />
                <button
                  onClick={() => setPreviewFiles(prev => prev.filter((_, j) => j !== i))}
                  className="absolute top-0.5 right-0.5 bg-destructive text-destructive-foreground rounded-full p-0.5"
                >
                  <X size={10} />
                </button>
              </div>
            ))}
          </div>
        )}

        <Button onClick={handleUpload} disabled={uploading} className="gap-1.5">
          {uploading ? <Loader2 size={14} className="animate-spin" /> : <Upload size={14} />}
          {uploading ? "Enviando..." : "Enviar Fotos"}
        </Button>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-2 items-center">
        <Select value={filterBarber} onValueChange={setFilterBarber}>
          <SelectTrigger className="w-[150px]"><SelectValue placeholder="Profissional" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Todos</SelectItem>
            {barbers.map(b => <SelectItem key={b.id} value={b.id}>{b.name}</SelectItem>)}
          </SelectContent>
        </Select>
        <Select value={filterCategory} onValueChange={setFilterCategory}>
          <SelectTrigger className="w-[140px]"><SelectValue placeholder="Categoria" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Todas</SelectItem>
            {CATEGORIES.map(c => <SelectItem key={c} value={c}>{c}</SelectItem>)}
          </SelectContent>
        </Select>
        <label className="flex items-center gap-1.5 text-sm cursor-pointer">
          <Checkbox checked={filterFeatured} onCheckedChange={(c) => setFilterFeatured(!!c)} />
          <Star size={14} /> Destaques
        </label>
      </div>

      {/* Gallery Grid */}
      {filtered.length > 0 ? (
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
          {filtered.map(photo => (
            <div key={photo.id} className={`relative group rounded-lg overflow-hidden border ${photo.is_active ? "border-border" : "border-destructive/50 opacity-60"}`}>
              <img src={photo.photo_url} alt={photo.caption || ""} className="w-full aspect-square object-cover" />

              {/* Badges */}
              <div className="absolute top-1 left-1 flex flex-wrap gap-1">
                {photo.is_featured && <Badge variant="default" className="text-[9px] px-1 py-0 h-4"><Star size={8} className="mr-0.5" />Destaque</Badge>}
                {photo.is_before_after && <Badge variant="secondary" className="text-[9px] px-1 py-0 h-4">A/D</Badge>}
                {!photo.is_active && <Badge variant="destructive" className="text-[9px] px-1 py-0 h-4">Inativo</Badge>}
              </div>

              {/* Info overlay */}
              <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/70 to-transparent px-2 py-1.5">
                <p className="text-xs font-medium truncate text-white">{photo.cut_name || "Sem nome"}</p>
                {photo.barber_name && <p className="text-[10px] text-white/70 truncate">{photo.barber_name}{photo.category ? ` • ${photo.category}` : ""}</p>}
              </div>

              {/* Action overlay */}
              <div className="absolute inset-0 bg-background/60 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-1.5">
                <Button size="icon" variant="outline" className="h-7 w-7" onClick={() => openEdit(photo)}><Edit size={12} /></Button>
                <Button size="icon" variant="outline" className="h-7 w-7" onClick={() => toggleActive(photo)}>
                  {photo.is_active ? <EyeOff size={12} /> : <Eye size={12} />}
                </Button>
                <Button size="icon" variant="outline" className="h-7 w-7" onClick={() => moveOrder(photo, "up")}><ChevronUp size={12} /></Button>
                <Button size="icon" variant="outline" className="h-7 w-7" onClick={() => moveOrder(photo, "down")}><ChevronDown size={12} /></Button>
                <Button size="icon" variant="destructive" className="h-7 w-7" onClick={() => handleDelete(photo)}><Trash2 size={12} /></Button>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <p className="text-sm text-muted-foreground text-center py-4">Nenhuma foto na galeria ainda.</p>
      )}

      {/* Edit Dialog */}
      <Dialog open={!!editPhoto} onOpenChange={(o) => !o && setEditPhoto(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Editar Foto</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div>
              <Label>Nome do corte</Label>
              <Input value={editCutName} onChange={e => setEditCutName(e.target.value)} placeholder="Ex: Degradê baixo navalhado, Social clássico" maxLength={80} className="mt-1" />
            </div>
            <div>
              <Label>Profissional</Label>
              <Select value={editBarberId} onValueChange={setEditBarberId}>
                <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">Nenhum</SelectItem>
                  {barbers.map(b => <SelectItem key={b.id} value={b.id}>{b.name}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Serviço</Label>
              <Select value={editServiceId} onValueChange={setEditServiceId}>
                <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">Nenhum</SelectItem>
                  {services.map(s => <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Categoria</Label>
              <Select value={editCategory} onValueChange={setEditCategory}>
                <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">Nenhuma</SelectItem>
                  {CATEGORIES.map(c => <SelectItem key={c} value={c}>{c}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Descrição</Label>
              <Textarea value={editDescription} onChange={e => setEditDescription(e.target.value)} className="mt-1" rows={2} />
            </div>
            <div>
              <Label>Tags</Label>
              <Input value={editTags} onChange={e => setEditTags(e.target.value)} placeholder="fade, razor" className="mt-1" />
            </div>
            <div className="flex flex-wrap gap-4">
              <label className="flex items-center gap-2 text-sm cursor-pointer">
                <Checkbox checked={editFeatured} onCheckedChange={(c) => setEditFeatured(!!c)} />
                Destaque
              </label>
              <label className="flex items-center gap-2 text-sm cursor-pointer">
                <Checkbox checked={editBarberCover} onCheckedChange={(c) => setEditBarberCover(!!c)} />
                Foto capa
              </label>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditPhoto(null)}>Cancelar</Button>
            <Button onClick={saveEdit} disabled={savingEdit}>
              {savingEdit ? <Loader2 size={14} className="animate-spin mr-1" /> : null}
              Salvar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </section>
  );
};

export default AdminGalleryManager;
