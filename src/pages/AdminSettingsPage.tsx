import { useState, useEffect, useCallback, useRef } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { Save, Store, MapPin, Clock, Phone, CreditCard, Plus, Trash2, Link as LinkIcon, Copy, CheckCircle, AlertTriangle, ImageIcon, Upload, X, Loader2, Camera, Shield, RefreshCw, Eye, EyeOff } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { useTenant } from "@/contexts/TenantContext";
import { slugify, getFullBarbershopUrl, isReservedSlug } from "@/lib/barbershopUrls";
import PaymentIntegrationConfig from "@/components/admin/PaymentIntegrationConfig";
import EvolutionApiConfig from "@/components/admin/EvolutionApiConfig";
import AdvancePaymentConfig from "@/components/admin/AdvancePaymentConfig";
import CancellationConfig from "@/components/admin/CancellationConfig";
import { useAuth } from "@/contexts/AuthContext";
import { useIsOwner } from "@/hooks/useIsOwner";

type BusinessHour = { day: string; hours: string[] };
type GalleryPhoto = { id: string; photo_url: string; caption: string | null; barber_id: string | null; barber_name?: string };
type BarberOption = { id: string; name: string };

const AdminSettingsPage = () => {
  const { toast } = useToast();
  const { barbershopId, slug: currentSlug, updateSlug } = useTenant();
  const { isAdmin } = useAuth();
  const { isOwner } = useIsOwner();
  const canAccessCredentials = isOwner;
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [settingsId, setSettingsId] = useState<string | null>(null);

  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [about, setAbout] = useState("");
  const [address, setAddress] = useState("");
  const [phone, setPhone] = useState("");
  const [whatsapp, setWhatsapp] = useState("");
  const [instagram, setInstagram] = useState("");
  const [businessHours, setBusinessHours] = useState<BusinessHour[]>([]);
  const [paymentMethods, setPaymentMethods] = useState<string[]>([]);
  const [newPayment, setNewPayment] = useState("");
  const [debouncedAddress, setDebouncedAddress] = useState("");
  const [gettingLocation, setGettingLocation] = useState(false);

  // Logo state
  const [logoUrl, setLogoUrl] = useState<string | null>(null);
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Slug state
  const [slugInput, setSlugInput] = useState("");
  const [originalSlug, setOriginalSlug] = useState("");
  const [slugAvailable, setSlugAvailable] = useState<boolean | null>(null);
  const [slugChecking, setSlugChecking] = useState(false);
  const [copied, setCopied] = useState(false);

  // Gallery state
  const [galleryPhotos, setGalleryPhotos] = useState<GalleryPhoto[]>([]);
  const [galleryBarbers, setGalleryBarbers] = useState<BarberOption[]>([]);
  const [uploadingGallery, setUploadingGallery] = useState(false);
  const [galleryCaption, setGalleryCaption] = useState("");
  const [galleryBarberId, setGalleryBarberId] = useState<string>("");
  const galleryInputRef = useRef<HTMLInputElement>(null);

  // API Key state
  const [apiKeyConfigured, setApiKeyConfigured] = useState(false);
  const [apiKeyMasked, setApiKeyMasked] = useState("");
  const [newlyGeneratedApiKey, setNewlyGeneratedApiKey] = useState<string | null>(null);
  const [apiKeyLoading, setApiKeyLoading] = useState(false);

  useEffect(() => {
    if (!barbershopId) return;
    const fetchData = async () => {
      const [settingsRes, shopRes] = await Promise.all([
        supabase.from("barbershop_settings").select("*").eq("barbershop_id", barbershopId).limit(1).single(),
        supabase.from("barbershops").select("slug, logo_url").eq("id", barbershopId).single(),
      ]);
      if (settingsRes.data) {
        const d = settingsRes.data;
        setSettingsId(d.id);
        setName(d.name || "");
        setDescription(d.description || "");
        setAbout(d.about || "");
        setAddress(d.address || "");
        setPhone(d.phone || "");
        setWhatsapp(d.whatsapp || "");
        setInstagram(d.instagram || "");
        setBusinessHours((d.business_hours as BusinessHour[]) || []);
        setPaymentMethods((d.payment_methods as string[]) || []);
        // API key status — only fetch if authorized
        if (canAccessCredentials) {
          const { data: keyData } = await supabase
            .from("tenant_api_keys")
            .select("api_key")
            .eq("barbershop_id", barbershopId)
            .maybeSingle();
          if (keyData?.api_key) {
            setApiKeyConfigured(true);
            setApiKeyMasked("••••••••" + keyData.api_key.slice(-8));
            // Log credential access
            await supabase.from("activity_logs").insert({
              action: "read",
              entity_type: "api_key",
              entity_id: barbershopId,
              description: "Credencial API Key visualizada",
              barbershop_id: barbershopId,
            }).then(() => {});
          }
        }
      }
      if (shopRes.data) {
        setSlugInput(shopRes.data.slug);
        setOriginalSlug(shopRes.data.slug);
        setLogoUrl((shopRes.data as any).logo_url || null);
      }
      setLoading(false);
    };
    fetchData();
  }, [barbershopId]);

  // Debounce address for map preview
  useEffect(() => {
    const timer = setTimeout(() => setDebouncedAddress(address), 1000);
    return () => clearTimeout(timer);
  }, [address]);

  // Fetch gallery photos and barbers
  const fetchGallery = useCallback(async () => {
    if (!barbershopId) return;
    const [photosRes, barbersRes] = await Promise.all([
      supabase.from("gallery_photos").select("id, photo_url, caption, barber_id").eq("barbershop_id", barbershopId).order("created_at", { ascending: false }),
      supabase.from("barbers").select("id, name").eq("barbershop_id", barbershopId).eq("is_active", true),
    ]);
    if (barbersRes.data) setGalleryBarbers(barbersRes.data);
    if (photosRes.data && barbersRes.data) {
      const barberMap = Object.fromEntries(barbersRes.data.map(b => [b.id, b.name]));
      setGalleryPhotos(photosRes.data.map(p => ({ ...p, barber_name: p.barber_id ? barberMap[p.barber_id] : undefined })));
    }
  }, [barbershopId]);

  useEffect(() => { fetchGallery(); }, [fetchGallery]);

  const handleGalleryUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0 || !barbershopId) return;
    setUploadingGallery(true);

    for (const file of Array.from(files)) {
      if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) continue;
      if (file.size > 5 * 1024 * 1024) continue;

      const ext = file.name.split(".").pop() || "jpg";
      const fileName = `${barbershopId}/${crypto.randomUUID()}.${ext}`;
      const { error: upErr } = await supabase.storage.from("gallery-photos").upload(fileName, file);
      if (upErr) continue;

      const { data: urlData } = supabase.storage.from("gallery-photos").getPublicUrl(fileName);
      await supabase.from("gallery_photos").insert({
        barbershop_id: barbershopId,
        photo_url: urlData.publicUrl,
        caption: galleryCaption || null,
        barber_id: galleryBarberId && galleryBarberId !== "none" ? galleryBarberId : null,
      } as any);
    }

    setGalleryCaption("");
    setGalleryBarberId("");
    setUploadingGallery(false);
    if (galleryInputRef.current) galleryInputRef.current.value = "";
    fetchGallery();
    toast({ title: "Fotos adicionadas!" });
  };

  const handleDeleteGalleryPhoto = async (photo: GalleryPhoto) => {
    const path = photo.photo_url.split("/gallery-photos/")[1];
    if (path) await supabase.storage.from("gallery-photos").remove([decodeURIComponent(path)]);
    await supabase.from("gallery_photos").delete().eq("id", photo.id);
    setGalleryPhotos(prev => prev.filter(p => p.id !== photo.id));
    toast({ title: "Foto removida" });
  };

  
  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !barbershopId) return;

    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      toast({ title: "Formato inválido", description: "Use JPG, PNG ou WebP.", variant: "destructive" });
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      toast({ title: "Arquivo muito grande", description: "O logo deve ter no máximo 2MB.", variant: "destructive" });
      return;
    }

    setUploadingLogo(true);
    const ext = file.name.split(".").pop() || "png";
    const path = `${barbershopId}/logo-${Date.now()}.${ext}`;

    // Remove old logo files first
    const { data: existingFiles } = await supabase.storage.from("barbershop-logos").list(barbershopId);
    if (existingFiles && existingFiles.length > 0) {
      await supabase.storage.from("barbershop-logos").remove(existingFiles.map(f => `${barbershopId}/${f.name}`));
    }

    const { error: uploadError } = await supabase.storage.from("barbershop-logos").upload(path, file, { upsert: true });
    if (uploadError) {
      toast({ title: "Erro no upload", description: uploadError.message, variant: "destructive" });
      setUploadingLogo(false);
      return;
    }

    const { data: urlData } = supabase.storage.from("barbershop-logos").getPublicUrl(path);
    const publicUrl = urlData.publicUrl;

    const { error: updateError } = await supabase.from("barbershops").update({ logo_url: publicUrl } as any).eq("id", barbershopId);
    if (updateError) {
      toast({ title: "Erro ao salvar logo", description: updateError.message, variant: "destructive" });
    } else {
      setLogoUrl(publicUrl);
      toast({ title: "Logo atualizado!" });
    }
    setUploadingLogo(false);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const handleRemoveLogo = async () => {
    if (!barbershopId) return;
    setUploadingLogo(true);

    const { data: existingFiles } = await supabase.storage.from("barbershop-logos").list(barbershopId);
    if (existingFiles && existingFiles.length > 0) {
      await supabase.storage.from("barbershop-logos").remove(existingFiles.map(f => `${barbershopId}/${f.name}`));
    }

    await supabase.from("barbershops").update({ logo_url: null } as any).eq("id", barbershopId);
    setLogoUrl(null);
    setUploadingLogo(false);
    toast({ title: "Logo removido" });
  };

  // Slug availability check with debounce
  useEffect(() => {
    const sanitized = slugify(slugInput);
    if (!sanitized || sanitized === originalSlug) {
      setSlugAvailable(null);
      return;
    }
    setSlugChecking(true);
    const timer = setTimeout(async () => {
      const { data } = await supabase
        .from("barbershops")
        .select("id")
        .eq("slug", sanitized)
        .neq("id", barbershopId!)
        .limit(1);
      setSlugAvailable(!data || data.length === 0);
      setSlugChecking(false);
    }, 500);
    return () => clearTimeout(timer);
  }, [slugInput, originalSlug, barbershopId]);

  const handleSlugChange = (value: string) => {
    setSlugInput(slugify(value));
  };

  const handleCopyLink = () => {
    const sanitized = slugify(slugInput);
    if (!sanitized) return;
    navigator.clipboard.writeText(getFullBarbershopUrl(sanitized));
    setCopied(true);
    toast({ title: "Link copiado!" });
    setTimeout(() => setCopied(false), 2000);
  };

  const handleSave = async () => {
    if (!settingsId || !barbershopId) return;
    const sanitizedSlug = slugify(slugInput);
    if (!sanitizedSlug) {
      toast({ title: "Slug inválido", description: "O link não pode ficar vazio.", variant: "destructive" });
      return;
    }
    if (isReservedSlug(sanitizedSlug)) {
      toast({ title: "Slug reservado", description: "Esse nome é reservado pelo sistema. Escolha outro.", variant: "destructive" });
      return;
    }
    if (sanitizedSlug !== originalSlug && slugAvailable === false) {
      toast({ title: "Slug indisponível", description: "Esse link já está em uso.", variant: "destructive" });
      return;
    }

    setSaving(true);

    // Save settings
    const { error: settingsError } = await supabase
      .from("barbershop_settings")
      .update({ 
        name: name.trim().substring(0, 100), 
        description: description.trim().substring(0, 500), 
        about: about.trim().substring(0, 2000), 
        address: address.trim().substring(0, 300), 
        phone: phone.trim().substring(0, 20), 
        whatsapp: whatsapp.trim().substring(0, 20), 
        instagram: instagram.trim().substring(0, 50), 
        business_hours: businessHours, 
        payment_methods: paymentMethods 
      })
      .eq("id", settingsId);

    // Save slug if changed
    let slugError = null;
    if (sanitizedSlug !== originalSlug) {
      const { error } = await supabase
        .from("barbershops")
        .update({ slug: sanitizedSlug })
        .eq("id", barbershopId);
      slugError = error;
      if (!error) {
        updateSlug(sanitizedSlug);
        setOriginalSlug(sanitizedSlug);
      }
    }

    setSaving(false);

    if (settingsError || slugError) {
      toast({ title: "Erro ao salvar", description: (settingsError || slugError)?.message, variant: "destructive" });
    } else {
      toast({ title: "Salvo!", description: "Informações atualizadas com sucesso." });
    }
  };

  const updateHour = (dayIndex: number, hourIndex: number, value: string) => {
    const updated = [...businessHours];
    updated[dayIndex].hours[hourIndex] = value;
    setBusinessHours(updated);
  };

  const addHourSlot = (dayIndex: number) => {
    const updated = [...businessHours];
    updated[dayIndex].hours.push("08:00 - 18:00");
    setBusinessHours(updated);
  };

  const removeHourSlot = (dayIndex: number, hourIndex: number) => {
    const updated = [...businessHours];
    updated[dayIndex].hours.splice(hourIndex, 1);
    setBusinessHours(updated);
  };

  const addPaymentMethod = () => {
    if (newPayment.trim() && !paymentMethods.includes(newPayment.trim())) {
      setPaymentMethods([...paymentMethods, newPayment.trim()]);
      setNewPayment("");
    }
  };

  if (loading) {
    return <div className="flex items-center justify-center h-64 text-muted-foreground">Carregando...</div>;
  }

  const sanitizedSlug = slugify(slugInput);
  const slugChanged = sanitizedSlug !== originalSlug;

  return (
    <div className="space-y-8 max-w-2xl mx-auto">
      <div>
        <h1 className="text-2xl font-bold">Configurações da Barbearia</h1>
        <p className="text-muted-foreground text-sm mt-1">
          Edite as informações que aparecem na página pública da sua barbearia.
        </p>
      </div>

      {/* Link Público */}
      <section className="bg-card border border-border rounded-xl p-6 space-y-4">
        <h2 className="text-lg font-bold flex items-center gap-2">
          <LinkIcon size={20} className="text-primary" /> Link Público
        </h2>
        <div>
          <Label htmlFor="slug">Slug (link da barbearia)</Label>
          <div className="flex flex-col sm:flex-row sm:items-center gap-2 mt-1">
            <span className="text-sm text-muted-foreground break-all">{window.location.origin}/</span>
            <Input
              id="slug"
              value={slugInput}
              onChange={(e) => handleSlugChange(e.target.value)}
              placeholder="minha-barbearia"
              className="flex-1"
            />
          </div>
          {slugChecking && <p className="text-xs text-muted-foreground mt-1">Verificando disponibilidade...</p>}
          {!slugChecking && slugChanged && slugAvailable === true && (
            <p className="text-xs text-green-600 dark:text-green-400 mt-1">✓ Disponível</p>
          )}
          {!slugChecking && slugChanged && slugAvailable === false && (
            <p className="text-xs text-destructive mt-1">✗ Slug já em uso</p>
          )}
          {!sanitizedSlug && <p className="text-xs text-destructive mt-1">O slug não pode ficar vazio.</p>}
        </div>

        {/* Preview */}
        {sanitizedSlug && (
          <div className="flex flex-col sm:flex-row items-start sm:items-center gap-2 bg-secondary/50 rounded-lg p-2.5 border border-border/50">
            <p className="text-xs text-muted-foreground break-all w-full sm:flex-1">
              {getFullBarbershopUrl(sanitizedSlug)}
            </p>
            <Button size="sm" variant="outline" onClick={handleCopyLink} className="w-full sm:w-auto shrink-0 gap-1.5 text-xs">
              {copied ? <CheckCircle size={14} /> : <Copy size={14} />}
              {copied ? "Copiado" : "Copiar"}
            </Button>
          </div>
        )}

        {slugChanged && (
          <div className="flex items-start gap-2 text-xs text-amber-600 dark:text-amber-400">
            <AlertTriangle size={14} className="shrink-0 mt-0.5" />
            <span>Alterar o link pode quebrar links antigos compartilhados.</span>
          </div>
        )}
      </section>

      {/* Identidade Visual */}
      <section className="bg-card border border-border rounded-xl p-6 space-y-4">
        <h2 className="text-lg font-bold flex items-center gap-2">
          <ImageIcon size={20} className="text-primary" /> Identidade Visual
        </h2>
        <div className="flex flex-col sm:flex-row items-center gap-4 sm:gap-6">
          <div className="w-24 h-24 rounded-full bg-secondary border-2 border-border flex items-center justify-center overflow-hidden shrink-0">
            {logoUrl ? (
              <img src={logoUrl} alt="Logo da barbearia" className="w-full h-full object-cover" />
            ) : (
              <Store size={32} className="text-muted-foreground" />
            )}
          </div>
          <div className="space-y-2">
            <p className="text-sm text-muted-foreground">JPG, PNG ou WebP. Máximo 2MB.</p>
            <div className="flex flex-wrap gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => fileInputRef.current?.click()}
                disabled={uploadingLogo}
                className="gap-1.5"
              >
                {uploadingLogo ? <Loader2 size={14} className="animate-spin" /> : <Upload size={14} />}
                {uploadingLogo ? "Enviando..." : "Alterar Logo"}
              </Button>
              {logoUrl && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={handleRemoveLogo}
                  disabled={uploadingLogo}
                  className="gap-1.5 text-destructive hover:text-destructive"
                >
                  <X size={14} />
                  Remover
                </Button>
              )}
            </div>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="hidden"
              onChange={handleLogoUpload}
            />
          </div>
        </div>
      </section>

      <section className="bg-card border border-border rounded-xl p-6 space-y-4">
        <h2 className="text-lg font-bold flex items-center gap-2">
          <Store size={20} className="text-primary" /> Informações Básicas
        </h2>
        <div>
          <Label htmlFor="name">Nome da Barbearia</Label>
          <Input id="name" value={name} onChange={(e) => setName(e.target.value)} className="mt-1" />
        </div>
        <div>
          <Label htmlFor="description">Descrição curta</Label>
          <Input id="description" value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Ex: Barbearia" className="mt-1" />
        </div>
        <div>
          <Label htmlFor="about">Quem somos</Label>
          <Textarea id="about" value={about} onChange={(e) => setAbout(e.target.value)} placeholder="Conte sobre a sua barbearia..." className="mt-1" rows={4} />
        </div>
      </section>

      {/* Localização */}
      <section className="bg-card border border-border rounded-xl p-6 space-y-4">
        <h2 className="text-lg font-bold flex items-center gap-2">
          <MapPin size={20} className="text-primary" /> Localização
        </h2>
        <div>
          <Label htmlFor="address">Endereço</Label>
          <Input id="address" value={address} onChange={(e) => setAddress(e.target.value)} placeholder="Rua, número, bairro, cidade" className="mt-1" />
        </div>
        {debouncedAddress.trim() && (
          <div className="space-y-2">
            <div className="rounded-lg overflow-hidden border border-border">
              <iframe
                title="Preview da localização"
                width="100%"
                height="180"
                style={{ border: 0 }}
                loading="lazy"
                referrerPolicy="no-referrer-when-downgrade"
                src={`https://www.google.com/maps?q=${encodeURIComponent(debouncedAddress)}&output=embed`}
              />
            </div>
            <a
              href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(debouncedAddress)}`}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-2 text-primary text-sm hover:underline"
            >
              <MapPin size={14} />
              Abrir no Google Maps
            </a>
          </div>
        )}
        <Button
          variant="outline"
          size="sm"
          className="w-full gap-2"
          disabled={gettingLocation}
          onClick={() => {
            if (!navigator.geolocation) {
              toast({ title: "GPS não suportado", description: "Seu navegador não suporta geolocalização.", variant: "destructive" });
              return;
            }
            setGettingLocation(true);
            navigator.geolocation.getCurrentPosition(
              async (position) => {
                const { latitude, longitude } = position.coords;
                try {
                  const res = await fetch(
                    `https://nominatim.openstreetmap.org/reverse?lat=${latitude}&lon=${longitude}&format=json&addressdetails=1`
                  );
                  const data = await res.json();
                  const addr = data.display_name || `${latitude}, ${longitude}`;
                  setAddress(addr);
                  if (settingsId) {
                    await supabase.from("barbershop_settings")
                      .update({ address: addr }).eq("id", settingsId);
                  }
                  toast({ title: "Localização salva!", description: addr });
                } catch {
                  toast({ title: "Erro ao obter endereço", variant: "destructive" });
                }
                setGettingLocation(false);
              },
              () => {
                toast({ title: "Erro ao obter localização", description: "Permita o acesso ao GPS.", variant: "destructive" });
                setGettingLocation(false);
              }
            );
          }}
        >
          {gettingLocation ? <Loader2 size={14} className="animate-spin" /> : <MapPin size={14} />}
          {gettingLocation ? "Obtendo localização..." : "Usar minha localização atual"}
        </Button>
      </section>

      {/* Contato */}
      <section className="bg-card border border-border rounded-xl p-6 space-y-4">
        <h2 className="text-lg font-bold flex items-center gap-2">
          <Phone size={20} className="text-primary" /> Contato
        </h2>
        <div>
          <Label htmlFor="phone">Telefone</Label>
          <Input id="phone" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="(11) 99999-9999" className="mt-1" />
        </div>
        <div>
          <Label htmlFor="whatsapp">WhatsApp</Label>
          <Input id="whatsapp" value={whatsapp} onChange={(e) => setWhatsapp(e.target.value)} placeholder="5511999999999" className="mt-1" />
        </div>
        <div>
          <Label htmlFor="instagram">Instagram</Label>
          <Input id="instagram" value={instagram} onChange={(e) => setInstagram(e.target.value)} placeholder="@suabarbearia" className="mt-1" />
        </div>
      </section>

      {/* Horário de Funcionamento */}
      <section className="bg-card border border-border rounded-xl p-6 space-y-4">
        <h2 className="text-lg font-bold flex items-center gap-2">
          <Clock size={20} className="text-primary" /> Horário de Funcionamento
        </h2>
        <div className="space-y-4">
          {businessHours.map((bh, di) => (
            <div key={bh.day} className="bg-secondary/30 rounded-lg p-4">
              <p className="font-semibold text-sm mb-2">{bh.day}</p>
              {bh.hours.map((h, hi) => (
                <div key={hi} className="flex items-center gap-2 mb-2">
                  <Input
                    value={h}
                    onChange={(e) => updateHour(di, hi, e.target.value)}
                    className="flex-1"
                    placeholder="08:00 - 18:00"
                  />
                  <button onClick={() => removeHourSlot(di, hi)} className="text-destructive hover:text-destructive/80 p-1">
                    <Trash2 size={16} />
                  </button>
                </div>
              ))}
              <button onClick={() => addHourSlot(di)} className="text-xs text-primary hover:underline flex items-center gap-1">
                <Plus size={14} /> Adicionar horário
              </button>
            </div>
          ))}
        </div>
      </section>

      {/* Formas de Pagamento */}
      <section className="bg-card border border-border rounded-xl p-6 space-y-4">
        <h2 className="text-lg font-bold flex items-center gap-2">
          <CreditCard size={20} className="text-primary" /> Formas de Pagamento
        </h2>
        <div className="flex flex-wrap gap-2">
          {paymentMethods.map((pm) => (
            <span key={pm} className="flex items-center gap-1.5 px-3 py-1.5 bg-secondary/50 rounded-full text-sm">
              {pm}
              <button onClick={() => setPaymentMethods(paymentMethods.filter(p => p !== pm))} className="text-destructive hover:text-destructive/80">
                <Trash2 size={14} />
              </button>
            </span>
          ))}
        </div>
        <div className="flex gap-2">
          <Input
            value={newPayment}
            onChange={(e) => setNewPayment(e.target.value)}
            placeholder="Ex: Pix, Dinheiro..."
            onKeyDown={(e) => e.key === "Enter" && addPaymentMethod()}
          />
          <Button variant="outline" onClick={addPaymentMethod} size="sm">
            <Plus size={16} />
          </Button>
        </div>
      </section>

      {/* Integração Mercado Pago — visível para todos os admins */}
      <section className="bg-card border border-border rounded-xl p-6 space-y-4">
        <h2 className="text-lg font-bold flex items-center gap-2">
          <CreditCard size={20} className="text-primary" /> Integração de Pagamento
        </h2>
        <PaymentIntegrationConfig />
      </section>

      {/* Evolution API — only for owner/support */}
      {canAccessCredentials && (
      <section className="bg-card border border-border rounded-xl p-6 space-y-4">
        <EvolutionApiConfig />
      </section>
      )}

      {/* API Key per Tenant — only for owner/support */}
      {canAccessCredentials && (
      <section className="bg-card border border-border rounded-xl p-6 space-y-4">
        <h2 className="text-lg font-bold flex items-center gap-2">
          <Shield size={20} className="text-primary" /> API Key — Integrações Externas
        </h2>
        <p className="text-sm text-muted-foreground">
          Use esta chave para autenticar sistemas externos que acessam a API desta barbearia. Envie no header <code className="text-xs bg-muted px-1 rounded">x-api-key</code>.
        </p>

        <div className="flex items-center gap-3">
          <span className="text-sm font-medium">Status:</span>
          {apiKeyConfigured ? (
            <Badge className="bg-green-600 hover:bg-green-700 text-white">Configurada</Badge>
          ) : (
            <Badge variant="destructive">Não configurada</Badge>
          )}
        </div>

        {apiKeyConfigured && !newlyGeneratedApiKey && (
          <div className="flex items-center gap-2">
            <Input value={apiKeyMasked} readOnly className="flex-1 font-mono" />
          </div>
        )}

        {newlyGeneratedApiKey && (
          <div className="rounded-md border border-yellow-500/50 bg-yellow-500/10 p-3 space-y-2">
            <p className="text-xs font-medium text-yellow-600 dark:text-yellow-400">
              ⚠️ Copie esta chave agora — ela não será exibida novamente!
            </p>
            <div className="flex items-center gap-2">
              <Input value={newlyGeneratedApiKey} readOnly className="flex-1 font-mono text-xs" />
              <Button size="sm" variant="outline" onClick={() => {
                navigator.clipboard.writeText(newlyGeneratedApiKey);
                toast({ title: "Copiado!", description: "API Key copiada para a área de transferência" });
              }}>
                <Copy size={16} />
              </Button>
            </div>
          </div>
        )}

        <div className="flex gap-2 pt-2">
          <Button
            onClick={async () => {
              if (!barbershopId) return;
              setApiKeyLoading(true);
              try {
                const bytes = new Uint8Array(32);
                crypto.getRandomValues(bytes);
                const hex = Array.from(bytes).map(b => b.toString(16).padStart(2, "0")).join("");

                const { error } = await supabase
                  .from("tenant_api_keys")
                  .upsert(
                    { barbershop_id: barbershopId, api_key: hex },
                    { onConflict: "barbershop_id" }
                  );

                if (error) {
                  toast({ title: "Erro", description: "Erro ao salvar API Key", variant: "destructive" });
                  return;
                }

                await supabase.from("activity_logs").insert({
                  action: "create",
                  entity_type: "api_key",
                  entity_id: barbershopId,
                  description: "API Key gerada/atualizada",
                  barbershop_id: barbershopId,
                });

                setApiKeyConfigured(true);
                setApiKeyMasked("••••••••" + hex.slice(-8));
                setNewlyGeneratedApiKey(hex);
                toast({ title: "Sucesso", description: "API Key gerada! Copie agora." });
              } finally {
                setApiKeyLoading(false);
              }
            }}
            disabled={apiKeyLoading}
            size="sm"
          >
            <RefreshCw size={16} className="mr-2" />
            {apiKeyConfigured ? "Regenerar" : "Gerar API Key"}
          </Button>

          {apiKeyConfigured && (
            <Button
              onClick={async () => {
                if (!barbershopId) return;
                setApiKeyLoading(true);
                try {
                  const { error } = await supabase
                    .from("tenant_api_keys")
                    .delete()
                    .eq("barbershop_id", barbershopId);

                  if (error) {
                    toast({ title: "Erro", description: "Erro ao revogar API Key", variant: "destructive" });
                    return;
                  }

                  await supabase.from("activity_logs").insert({
                    action: "delete",
                    entity_type: "api_key",
                    entity_id: barbershopId,
                    description: "API Key revogada",
                    barbershop_id: barbershopId,
                  });

                  setApiKeyConfigured(false);
                  setApiKeyMasked("");
                  setNewlyGeneratedApiKey(null);
                  toast({ title: "Revogada", description: "API Key removida com sucesso" });
                } finally {
                  setApiKeyLoading(false);
                }
              }}
              disabled={apiKeyLoading}
              variant="destructive"
              size="sm"
            >
              <Trash2 size={16} className="mr-2" />
              Revogar
            </Button>
          )}
        </div>
      </section>
      )}
      {/* Pagamento Antecipado e Bloqueio */}
      <AdvancePaymentConfig />

      {/* Cancelamento pelo Cliente */}
      <CancellationConfig />


      <Button onClick={handleSave} disabled={saving || (slugChanged && slugAvailable === false) || !sanitizedSlug} className="w-full bg-gradient-gold text-primary-foreground hover:opacity-90 gap-2">
        <Save size={18} />
        {saving ? "Salvando..." : "Salvar Alterações"}
      </Button>
    </div>
  );
};

export default AdminSettingsPage;
