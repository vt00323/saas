import { useState, useEffect } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import {
  CalendarDays, Star, MapPin, Clock, CreditCard, Banknote,
  QrCode, Phone, Instagram, Scissors, Users, Package, ChevronRight, Camera
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { motion } from "framer-motion";
import PublicHeader from "@/components/PublicHeader";
import PublicSideMenu from "@/components/PublicSideMenu";
import PublicGallery from "@/components/gallery/PublicGallery";
import type { MenuItem } from "@/components/PublicSideMenu";
import { getBarbershopUrl, getSchedulingUrl, getProductsUrl, isReservedSlug } from "@/lib/barbershopUrls";
import NotFound from "@/pages/NotFound";

type Barber = { id: string; name: string; bio: string | null; photo_url: string | null };
type Service = { id: string; name: string; description: string | null; price: number; duration_minutes: number; photo_url: string | null };
type Product = { id: string; name: string; description: string | null; price: number; is_active: boolean };
type GalleryPhoto = { id: string; photo_url: string; caption: string | null; barber_id: string | null; barber_name?: string };
type BusinessHour = { day: string; hours: string[] };
type Settings = {
  name: string;
  description: string;
  about: string;
  address: string;
  phone: string;
  whatsapp: string;
  instagram: string;
  business_hours: BusinessHour[];
  payment_methods: string[];
};

const paymentIcons: Record<string, { icon: React.ElementType; color: string }> = {
  "Crédito": { icon: CreditCard, color: "text-blue-600 dark:text-blue-400" },
  "Débito": { icon: CreditCard, color: "text-purple-600 dark:text-purple-400" },
  "Dinheiro": { icon: Banknote, color: "text-yellow-600 dark:text-yellow-400" },
  "Pix": { icon: QrCode, color: "text-green-600 dark:text-green-400" },
  "Cartão": { icon: CreditCard, color: "text-blue-600 dark:text-blue-400" },
};

const BarbershopPage = () => {
  const { slug } = useParams<{ slug: string }>();
  const navigate = useNavigate();
  const { user, signOut } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);
  const [barbers, setBarbers] = useState<Barber[]>([]);
  const [services, setServices] = useState<Service[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [settings, setSettings] = useState<Settings | null>(null);
  const [logoUrl, setLogoUrl] = useState<string | null>(null);
  const [barbershopId, setBarbershopId] = useState<string | null>(null);
  const [tenantBlocked, setTenantBlocked] = useState(false);
  const [notFound, setNotFound] = useState(false);

  useEffect(() => {
    if (!slug) return;
    if (isReservedSlug(slug)) {
      setNotFound(true);
      return;
    }
    const fetchData = async () => {
      // Find barbershop by slug (uses RPC to hide billing/plan fields)
      const { data: shopRaw } = await supabase.rpc("get_public_barbershop" as any, { _slug: slug });
      const shop = shopRaw as any;

      if (!shop) {
        setNotFound(true);
        return;
      }

      // Save slug to localStorage for pages without useParams
      localStorage.setItem("tenant_slug", slug);
      setBarbershopId(shop.id);
      if (shop.logo_url) setLogoUrl(shop.logo_url);
      if (shop.status === "blocked" || shop.status === "canceled") {
        setTenantBlocked(true);
      }

      // Use RPC for barbers (hides phone)
      const [barbersResult, s, st, p] = await Promise.all([
        supabase.rpc("get_public_barbers" as any, { _barbershop_id: shop.id }),
        supabase.from("services").select("id, name, description, price, duration_minutes, photo_url").eq("is_active", true).eq("barbershop_id", shop.id),
        supabase
          .from("barbershop_settings")
          .select("*")
          .eq("barbershop_id", shop.id)
          .order("updated_at", { ascending: false })
          .limit(10),
        supabase.from("products").select("id, name, description, price, is_active").eq("is_active", true).eq("barbershop_id", shop.id).order("name"),
      ]);

      if (barbersResult.data) setBarbers(barbersResult.data as any);
      if (s.data) setServices(s.data);
      if (p.data) setProducts(p.data);
      const settingsRows = (st.data as any[] | null) ?? [];
      const pickLatestText = (field: string) =>
        settingsRows
          .map((row) => row?.[field])
          .find((value) => typeof value === "string" && value.trim().length > 0)
          ?.trim() || "";
      const pickLatestValue = (field: string) =>
        settingsRows
          .map((row) => row?.[field])
          .find((value) => value !== null && value !== undefined);

      const resolvedShopName = pickLatestText("name") || shop.name?.trim() || "Barbearia";
      const resolvedShopDescription = pickLatestText("description")
        || shop.description?.trim()
        || pickLatestText("about")
        || shop.about?.trim()
        || "";
      const resolvedShopAbout = pickLatestText("about") || shop.about?.trim() || resolvedShopDescription;
      localStorage.setItem("tenant_name", resolvedShopName);
      setSettings({
        name: resolvedShopName,
        description: resolvedShopDescription,
        about: resolvedShopAbout,
        address: pickLatestText("address"),
        phone: pickLatestText("phone"),
        whatsapp: pickLatestText("whatsapp"),
        instagram: pickLatestText("instagram"),
        business_hours: (pickLatestValue("business_hours") as BusinessHour[]) || [],
        payment_methods: (pickLatestValue("payment_methods") as string[]) || [],
      });
    };
    fetchData();
  }, [slug]);

  // Poll barbershop status every 10s so block/unblock reflects in real-time
  useEffect(() => {
    if (!barbershopId) return;
    let mounted = true;
    const poll = async () => {
      const { data } = await supabase
        .from("barbershops")
        .select("status")
        .eq("id", barbershopId)
        .single();
      if (data && mounted) {
        const blocked = data.status === "blocked" || data.status === "canceled";
        setTenantBlocked(blocked);
      }
    };
    const interval = window.setInterval(poll, 10_000);
    return () => { mounted = false; window.clearInterval(interval); };
  }, [barbershopId]);

  if (notFound) {
    return <NotFound />;
  }

  const handleSchedule = () => navigate(getSchedulingUrl(slug!));

  const storedShopName = localStorage.getItem("tenant_name")?.trim() || "";
  const shopName = settings?.name?.trim() || storedShopName || "Barbearia";
  const shopDescription = settings?.description?.trim() || settings?.about?.trim() || "";
  const initials = shopName.split(" ").map(w => w[0]).join("").slice(0, 2).toUpperCase();

  const sideMenuItems: MenuItem[] = [
    { label: "Agendar Horário", icon: <CalendarDays size={18} className="text-primary" />, onClick: handleSchedule },
    { label: "Serviços", icon: <Scissors size={18} className="text-muted-foreground" />, onClick: () => document.getElementById("servicos")?.scrollIntoView({ behavior: "smooth" }) },
    { label: "Produtos", icon: <Package size={18} className="text-muted-foreground" />, onClick: () => navigate(getProductsUrl(slug!)) },
    { label: "Profissionais", icon: <Users size={18} className="text-muted-foreground" />, onClick: () => document.getElementById("profissionais")?.scrollIntoView({ behavior: "smooth" }) },
    { label: "Informações", icon: <MapPin size={18} className="text-muted-foreground" />, onClick: () => document.getElementById("info")?.scrollIntoView({ behavior: "smooth" }) },
  ];

  return (
    <div className="min-h-screen bg-background">
      <PublicHeader shopName={shopName} logoUrl={logoUrl} onMenuOpen={() => setMenuOpen(true)} slug={slug} />
      <PublicSideMenu
        open={menuOpen}
        onClose={() => setMenuOpen(false)}
        shopName={shopName}
        logoUrl={logoUrl}
        menuItems={sideMenuItems}
        slug={slug}
      />
      {/* Main Content */}
      <div className="max-w-3xl mx-auto px-4 py-8 space-y-6">
        {/* Hero Card */}
        <motion.div
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ type: "spring", stiffness: 300, damping: 24 }}
          className="bg-card rounded-2xl border border-border p-6 md:p-8 shadow-gold relative overflow-hidden"
        >
          {/* Decorative gradient accent */}
          <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-gold rounded-t-2xl" />

          <div className="flex items-start gap-4 mb-6">
            <motion.div
              whileHover={{ scale: 1.08, rotate: 2 }}
              transition={{ type: "spring", stiffness: 400, damping: 15 }}
              className="w-16 h-16 rounded-xl bg-primary/20 flex items-center justify-center text-2xl font-bold text-primary overflow-hidden ring-2 ring-primary/20 shrink-0"
            >
              {logoUrl ? <img src={logoUrl} alt="Logo" className="w-full h-full object-cover" /> : initials}
            </motion.div>
            <div className="min-w-0 flex-1">
              <h1 className="text-2xl font-bold break-words leading-tight">{shopName}</h1>
              {shopDescription && (
                <p className="text-sm md:text-base text-muted-foreground mt-1 break-words">{shopDescription}</p>
              )}
              <div className="flex items-center gap-1.5 mt-2 flex-wrap">
                {[1, 2, 3, 4, 5].map((i) => (
                  <motion.div
                    key={i}
                    initial={{ opacity: 0, scale: 0 }}
                    animate={{ opacity: 1, scale: 1 }}
                    transition={{ delay: 0.3 + i * 0.05, type: "spring", stiffness: 500 }}
                  >
                    <Star size={14} className="fill-amber-400 text-amber-400" />
                  </motion.div>
                ))}
              </div>
            </div>
          </div>

          <div className="space-y-3">
            <h2 className="text-xl md:text-2xl font-bold">
              Agende Seu <span className="text-gradient-gold">Horário</span>
            </h2>
            <p className="text-muted-foreground text-sm">
              Escolha serviço, profissional e horário disponível.
            </p>
          </div>

          {tenantBlocked ? (
            <div className="w-full mt-6 text-center space-y-2">
              <Button disabled className="w-full gap-2 font-semibold py-6 text-base opacity-50">
                <CalendarDays size={20} />
                Agendar Horário
              </Button>
              <p className="text-sm text-muted-foreground">Agendamentos temporariamente indisponíveis</p>
            </div>
          ) : (
            <motion.div whileHover={{ scale: 1.01 }} whileTap={{ scale: 0.98 }} className="mt-6">
              <Button
                onClick={handleSchedule}
                className="w-full bg-gradient-gold text-primary-foreground hover:opacity-90 gap-2 font-semibold py-6 text-base glow-gold"
              >
                <CalendarDays size={20} />
                Agendar Horário
              </Button>
            </motion.div>
          )}

          {!user && (
            <p className="text-center text-xs text-muted-foreground mt-3">
              <button onClick={() => navigate(`/login?redirect=/${slug}`)} className="text-primary hover:underline font-medium">
                Entre ou crie sua conta
              </button>{" "}
              para acompanhar seus agendamentos
            </p>
          )}
        </motion.div>

        {/* Services */}
        <motion.div
          id="servicos"
          initial={{ opacity: 0, y: 25 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ type: "spring", stiffness: 200, damping: 20 }}
          className="bg-card rounded-2xl border border-border p-6 hover:border-primary/40 hover:shadow-[0_16px_48px_-12px_hsl(var(--primary)/0.12)] transition-all duration-300 group"
        >
          <div className="flex items-center gap-2 mb-5">
            <motion.div
              className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center group-hover:bg-primary/20 transition-colors duration-300"
              whileHover={{ rotate: [0, -10, 10, 0], transition: { duration: 0.5 } }}
            >
              <Scissors size={20} className="text-primary group-hover:scale-110 transition-transform duration-300" />
            </motion.div>
            <h2 className="text-lg font-bold group-hover:text-primary transition-colors duration-300">Serviços</h2>
          </div>
          <div className="space-y-3">
            {services.map((s, idx) => (
              <motion.div
                key={s.id}
                initial={{ opacity: 0, x: -15 }}
                whileInView={{ opacity: 1, x: 0 }}
                viewport={{ once: true }}
                transition={{ delay: idx * 0.06, type: "spring", stiffness: 200, damping: 20 }}
                whileHover={{
                  y: -6,
                  scale: 1.02,
                  transition: { type: "spring", stiffness: 400, damping: 15 },
                }}
                whileTap={{ scale: 0.98 }}
                className="rounded-xl bg-secondary/30 border border-border/50 hover:border-primary/40 hover:shadow-[0_16px_48px_-12px_hsl(var(--primary)/0.12)] transition-all duration-300 cursor-pointer group/item overflow-hidden flex items-center justify-between p-4"
                onClick={handleSchedule}
              >
                {s.photo_url && (
                  <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-lg flex-shrink-0 overflow-hidden mr-3">
                    <img src={s.photo_url} alt={s.name} className="w-full h-full object-cover" />
                  </div>
                )}
                <div className="flex-1 flex items-center justify-between min-w-0">
                  <div>
                    <p className="font-semibold text-sm group-hover/item:text-primary transition-colors duration-300">{s.name}</p>
                    {s.description && <p className="text-xs text-muted-foreground mt-0.5 line-clamp-1">{s.description}</p>}
                    <p className="text-xs text-muted-foreground mt-1">
                      <Clock size={12} className="inline mr-1" />{s.duration_minutes} min
                    </p>
                  </div>
                  <div className="text-right flex flex-col items-end gap-1">
                    <p className="font-bold text-primary">R$ {s.price.toFixed(2)}</p>
                    <ChevronRight size={14} className="text-muted-foreground group-hover/item:text-primary group-hover/item:translate-x-1 transition-all duration-300" />
                  </div>
                </div>
              </motion.div>
            ))}
            {services.length === 0 && (
              <p className="text-sm text-muted-foreground text-center py-4">Nenhum serviço cadastrado</p>
            )}
          </div>
        </motion.div>

        {/* Products */}
        {products.length > 0 && (
          <motion.div
            id="produtos"
            initial={{ opacity: 0, y: 25 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ type: "spring", stiffness: 200, damping: 20 }}
            className="bg-card rounded-2xl border border-border p-6 hover:border-primary/40 hover:shadow-[0_16px_48px_-12px_hsl(var(--primary)/0.12)] transition-all duration-300 group"
          >
            <div className="flex items-center justify-between mb-5">
              <div className="flex items-center gap-2">
                <motion.div
                  className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center group-hover:bg-primary/20 transition-colors duration-300"
                  whileHover={{ rotate: [0, -10, 10, 0], transition: { duration: 0.5 } }}
                >
                  <Package size={20} className="text-primary group-hover:scale-110 transition-transform duration-300" />
                </motion.div>
                <h2 className="text-lg font-bold group-hover:text-primary transition-colors duration-300">Produtos Disponíveis</h2>
              </div>
              <motion.div whileHover={{ x: 3 }} whileTap={{ scale: 0.95 }}>
                <Button variant="outline" size="sm" onClick={() => navigate(getProductsUrl(slug!))} className="border-border text-foreground hover:bg-muted text-xs gap-1">
                  Ver todos <ChevronRight size={14} />
                </Button>
              </motion.div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {products.slice(0, 4).map((p, idx) => (
                <motion.div
                  key={p.id}
                  initial={{ opacity: 0, y: 25 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true }}
                  transition={{ delay: idx * 0.08, type: "spring", stiffness: 200, damping: 20 }}
                  whileHover={{
                    y: -6,
                    scale: 1.02,
                    transition: { type: "spring", stiffness: 400, damping: 15 },
                  }}
                  whileTap={{ scale: 0.98 }}
                  className="p-4 rounded-xl bg-secondary/30 border border-border/50 hover:border-primary/40 hover:shadow-[0_16px_48px_-12px_hsl(var(--primary)/0.12)] transition-all duration-300 group/card cursor-pointer"
                >
                  <div className="flex items-start gap-3">
                    <motion.div
                      className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center shrink-0 group-hover/card:bg-primary/20 transition-colors duration-300"
                      whileHover={{ rotate: [0, -10, 10, 0], transition: { duration: 0.5 } }}
                    >
                      <Package size={18} className="text-primary" />
                    </motion.div>
                    <div className="flex-1 min-w-0">
                      <p className="font-semibold text-sm group-hover/card:text-primary transition-colors duration-300">{p.name}</p>
                      {p.description && <p className="text-xs text-muted-foreground mt-0.5 line-clamp-2">{p.description}</p>}
                    </div>
                    <p className="font-bold text-primary shrink-0">R$ {Number(p.price).toFixed(2)}</p>
                  </div>
                  <Button
                    onClick={() => navigate(`/checkout?product_id=${p.id}`)}
                    size="sm"
                    className="w-full mt-3 bg-gradient-gold text-primary-foreground hover:opacity-90 gap-1 text-xs"
                  >
                    <CreditCard size={14} /> Comprar
                  </Button>
                </motion.div>
              ))}
            </div>
          </motion.div>
        )}

        {/* Professionals */}
        <motion.div
          id="profissionais"
          initial={{ opacity: 0, y: 25 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ type: "spring", stiffness: 200, damping: 20 }}
          className="bg-card rounded-2xl border border-border p-6 hover:border-primary/40 hover:shadow-[0_16px_48px_-12px_hsl(var(--primary)/0.12)] transition-all duration-300 group"
        >
          <div className="flex items-center gap-2 mb-5">
            <motion.div
              className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center group-hover:bg-primary/20 transition-colors duration-300"
              whileHover={{ rotate: [0, -10, 10, 0], transition: { duration: 0.5 } }}
            >
              <Users size={20} className="text-primary group-hover:scale-110 transition-transform duration-300" />
            </motion.div>
            <h2 className="text-lg font-bold group-hover:text-primary transition-colors duration-300">Profissionais</h2>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {barbers.map((b, idx) => (
              <motion.div
                key={b.id}
                initial={{ opacity: 0, y: 25 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: idx * 0.1, type: "spring", stiffness: 200, damping: 20 }}
                whileHover={{
                  y: -6,
                  scale: 1.03,
                  transition: { type: "spring", stiffness: 400, damping: 15 },
                }}
                whileTap={{ scale: 0.98 }}
                className="flex items-center gap-3 p-4 rounded-xl bg-secondary/30 border border-border/50 hover:border-primary/40 hover:shadow-[0_16px_48px_-12px_hsl(var(--primary)/0.12)] transition-all duration-300 cursor-pointer group/barber"
                onClick={handleSchedule}
              >
                <motion.div
                  className="w-12 h-12 rounded-full bg-gradient-gold flex items-center justify-center text-primary-foreground font-bold text-sm shrink-0 ring-2 ring-primary/20"
                  whileHover={{ scale: 1.15, rotate: 5, transition: { type: "spring", stiffness: 400 } }}
                >
                  {b.name.split(" ").map(w => w[0]).join("").slice(0, 2).toUpperCase()}
                </motion.div>
                <div className="flex-1 min-w-0">
                  <p className="font-semibold text-sm group-hover/barber:text-primary transition-colors duration-300">{b.name}</p>
                  {b.bio && <p className="text-xs text-muted-foreground mt-0.5 line-clamp-2">{b.bio}</p>}
                </div>
                <ChevronRight size={16} className="text-muted-foreground shrink-0 group-hover/barber:text-primary group-hover/barber:translate-x-1 transition-all duration-300" />
              </motion.div>
            ))}
            {barbers.length === 0 && (
              <p className="text-sm text-muted-foreground text-center py-4 col-span-2">Nenhum profissional cadastrado</p>
            )}
          </div>
        </motion.div>

        {/* Gallery */}
        {barbershopId && <PublicGallery barbershopId={barbershopId} />}

        {/* Info Section */}
        <motion.div
          id="info"
          initial={{ opacity: 0, y: 25 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ type: "spring", stiffness: 200, damping: 20 }}
          className="bg-card rounded-2xl border border-border p-6 space-y-6 hover:border-primary/40 hover:shadow-[0_16px_48px_-12px_hsl(var(--primary)/0.12)] transition-all duration-300"
        >
          {/* About */}
          {settings?.about && (
            <>
              <div>
                <h2 className="text-lg font-bold mb-2">Quem somos</h2>
                <p className="text-muted-foreground text-sm">{settings.about}</p>
              </div>
              <div className="border-t border-border" />
            </>
          )}

          {/* Location */}
          {settings?.address && (
            <>
              <div>
                <h2 className="text-lg font-bold mb-2">Localização</h2>
                <div className="flex items-center gap-2 text-muted-foreground text-sm mb-3">
                  <MapPin size={16} className="shrink-0" />
                  <span>{settings.address}</span>
                </div>
                <div className="rounded-lg overflow-hidden border border-border">
                  <iframe
                    title="Localização da barbearia"
                    width="100%"
                    height="180"
                    style={{ border: 0 }}
                    loading="lazy"
                    referrerPolicy="no-referrer-when-downgrade"
                    src={`https://www.google.com/maps?q=${encodeURIComponent(settings.address)}&output=embed`}
                  />
                </div>
                <a
                  href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(settings.address)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-2 text-primary text-sm hover:underline mt-2"
                >
                  <MapPin size={14} />
                  Abrir no Google Maps
                </a>
              </div>
              <div className="border-t border-border" />
            </>
          )}

          {/* Business Hours */}
          <div>
            <h2 className="text-lg font-bold mb-3">Horário de Funcionamento</h2>
            <div className="space-y-2">
              {(settings?.business_hours || []).map((bh) => (
                <div key={bh.day} className="bg-secondary/30 rounded-lg p-3">
                  <p className="font-medium text-sm text-muted-foreground mb-1">{bh.day}</p>
                  {bh.hours.map((h, i) => (
                    <div key={i} className="flex items-center gap-2 text-sm text-muted-foreground">
                      <Clock size={14} />
                      <span>{h}</span>
                    </div>
                  ))}
                </div>
              ))}
              {(!settings?.business_hours || settings.business_hours.length === 0) && (
                <p className="text-muted-foreground text-sm">Não informado</p>
              )}
            </div>
          </div>
          <div className="border-t border-border" />

          {/* Contact */}
          <div>
            <h2 className="text-lg font-bold mb-2">Contato</h2>
            <div className="space-y-2 text-sm text-muted-foreground">
              {settings?.phone && (
                <div className="flex items-center gap-2">
                  <Phone size={16} />
                  <span>{settings.phone}</span>
                </div>
              )}
              {settings?.whatsapp && (
                <a href={`https://wa.me/${settings.whatsapp}`} target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 text-green-600 dark:text-green-400 hover:underline">
                  <Phone size={16} />
                  <span>WhatsApp</span>
                </a>
              )}
              {settings?.instagram && (
                <a href={`https://instagram.com/${settings.instagram.replace("@", "")}`} target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 text-pink-600 dark:text-pink-400 hover:underline">
                  <Instagram size={16} />
                  <span>{settings.instagram}</span>
                </a>
              )}
              {!settings?.phone && !settings?.whatsapp && !settings?.instagram && (
                <p>Não informado</p>
              )}
            </div>
          </div>

          {/* Payment Methods */}
          {settings?.payment_methods && settings.payment_methods.length > 0 && (
            <>
              <div className="border-t border-border" />
              <div>
                <h2 className="text-lg font-bold mb-3">Formas de Pagamento</h2>
                <div className="flex gap-6 flex-wrap">
                  {settings.payment_methods.map((pm) => {
                    const iconData = paymentIcons[pm] || { icon: CreditCard, color: "text-muted-foreground" };
                    const Icon = iconData.icon;
                    return (
                      <motion.div
                        key={pm}
                        className="flex flex-col items-center gap-1"
                        whileHover={{ scale: 1.15, y: -4, transition: { type: "spring", stiffness: 400, damping: 15 } }}
                      >
                        <Icon size={28} className={iconData.color} />
                        <span className="text-xs text-muted-foreground">{pm}</span>
                      </motion.div>
                    );
                  })}
                </div>
              </div>
            </>
          )}
        </motion.div>

        {/* CTA */}
        <motion.div
          initial={{ opacity: 0, y: 25 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ type: "spring", stiffness: 200, damping: 20 }}
          className="bg-card rounded-2xl border border-primary/20 p-8 text-center relative overflow-hidden"
        >
          <div className="absolute inset-0 bg-gradient-to-br from-primary/5 via-transparent to-primary/5 pointer-events-none" />
          <div className="relative">
            <h2 className="text-xl font-bold mb-2">Pronto para agendar?</h2>
            <p className="text-muted-foreground text-sm mb-5">Escolha o melhor horário e garanta sua vaga.</p>
            <motion.div whileHover={{ scale: 1.03 }} whileTap={{ scale: 0.97 }}>
              <Button
                onClick={handleSchedule}
                className="bg-gradient-gold text-primary-foreground hover:opacity-90 gap-2 font-semibold px-8 py-5 glow-gold"
              >
                <CalendarDays size={18} />
                Agendar Horário
              </Button>
            </motion.div>
          </div>
        </motion.div>

        {/* Footer */}
        <div className="text-center py-4">
          <p className="text-xs text-muted-foreground">
            © 2026 {shopName}. Todos os direitos reservados.
          </p>
        </div>
      </div>
    </div>
  );
};

export default BarbershopPage;
