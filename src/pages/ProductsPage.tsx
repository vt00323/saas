import { useState, useEffect } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Package, ShoppingCart, CalendarDays, Loader2, Scissors } from "lucide-react";
import { Button } from "@/components/ui/button";
import { motion } from "framer-motion";
import PublicHeader from "@/components/PublicHeader";
import PublicSideMenu from "@/components/PublicSideMenu";
import type { MenuItem } from "@/components/PublicSideMenu";
import { getBarbershopUrl, getSchedulingUrl, isReservedSlug } from "@/lib/barbershopUrls";
import NotFound from "@/pages/NotFound";

type Product = {
  id: string;
  name: string;
  description: string | null;
  price: number;
  photo_url: string | null;
  stock: number;
  is_active: boolean;
};

const ProductsPage = () => {
  const { slug } = useParams<{ slug: string }>();
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [shopName, setShopName] = useState(() => localStorage.getItem("tenant_name")?.trim() || "Barbearia");
  const [logoUrl, setLogoUrl] = useState<string | null>(null);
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

      localStorage.setItem("tenant_slug", slug);
      if (shop.logo_url) setLogoUrl(shop.logo_url);

      const [{ data: prods }, { data: settings }] = await Promise.all([
        supabase.from("products").select("id, name, description, price, photo_url, stock, is_active").eq("is_active", true).eq("barbershop_id", shop.id).order("name"),
        supabase
          .from("barbershop_settings")
          .select("name")
          .eq("barbershop_id", shop.id)
          .order("updated_at", { ascending: false })
          .limit(1)
          .maybeSingle(),
      ]);
      if (prods) setProducts(prods);
      const resolvedShopName = settings?.name?.trim() || shop.name?.trim() || "Barbearia";
      setShopName(resolvedShopName);
      localStorage.setItem("tenant_name", resolvedShopName);
      setLoading(false);
    };
    fetchData();
  }, [slug]);

  const handleBuy = (product: Product) => {
    navigate(`/checkout?product_id=${product.id}`);
  };

  const handleSchedule = () => {
    navigate(getSchedulingUrl(slug!));
  };

  if (notFound) {
    return <NotFound />;
  }

  return (
    <div className="min-h-screen bg-background">
      <PublicHeader shopName={shopName} logoUrl={logoUrl} onMenuOpen={() => setMenuOpen(true)} slug={slug} />
      <PublicSideMenu
        open={menuOpen}
        onClose={() => setMenuOpen(false)}
        shopName={shopName}
        logoUrl={logoUrl}
        menuItems={[
          { label: "Voltar à Barbearia", icon: <Scissors size={18} className="text-muted-foreground" />, onClick: () => navigate(getBarbershopUrl(slug!)) },
          { label: "Agendar", icon: <CalendarDays size={18} className="text-primary" />, onClick: () => navigate(getSchedulingUrl(slug!)) },
          { label: "Produtos", icon: <Package size={18} className="text-primary" />, onClick: () => {} },
        ] as MenuItem[]}
        slug={slug}
      />

      <div className="max-w-3xl mx-auto px-4 py-8">
        <motion.div initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} transition={{ type: "spring", stiffness: 300, damping: 24 }}>
          <h1 className="text-3xl font-extrabold mb-2">
            Nossos <span className="text-gradient-gold">Produtos</span>
          </h1>
          <p className="text-muted-foreground text-sm mb-8">
            Confira os produtos disponíveis e compre de forma rápida e segura.
          </p>
        </motion.div>

        {loading ? (
          <div className="flex items-center justify-center py-20">
            <Loader2 className="animate-spin text-primary" size={32} />
          </div>
        ) : products.length === 0 ? (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ type: "spring", stiffness: 300, damping: 24 }}
            className="bg-card border border-border rounded-2xl p-8 text-center"
          >
            <div className="w-16 h-16 rounded-2xl bg-primary/10 flex items-center justify-center mx-auto mb-4">
              <Package size={32} className="text-primary" />
            </div>
            <h2 className="text-lg font-bold mb-2">Nenhum produto disponível</h2>
            <p className="text-muted-foreground text-sm mb-6">Em breve teremos novidades!</p>
            <motion.div whileHover={{ scale: 1.03 }} whileTap={{ scale: 0.97 }}>
              <Button onClick={handleSchedule} className="bg-gradient-gold text-primary-foreground hover:opacity-90 gap-2 glow-gold">
                <CalendarDays size={18} /> Agendar Horário
              </Button>
            </motion.div>
          </motion.div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {products.map((product, i) => (
              <motion.div
                key={product.id}
                initial={{ opacity: 0, y: 25 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: i * 0.08, type: "spring", stiffness: 200, damping: 20 }}
                whileHover={{
                  y: -6,
                  scale: 1.02,
                  transition: { type: "spring", stiffness: 400, damping: 15 },
                }}
                whileTap={{ scale: 0.98 }}
                className="bg-card border border-border rounded-2xl overflow-hidden hover:border-primary/40 hover:shadow-[0_16px_48px_-12px_hsl(var(--primary)/0.12)] transition-all duration-300 group"
              >
                {/* Product Image */}
                <div className="aspect-[4/3] bg-secondary/30 flex items-center justify-center overflow-hidden">
                  {product.photo_url ? (
                    <img
                      src={product.photo_url}
                      alt={product.name}
                      className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-500"
                      loading="lazy"
                    />
                  ) : (
                    <div className="w-16 h-16 rounded-2xl bg-primary/10 flex items-center justify-center">
                      <Package size={32} className="text-primary/40" />
                    </div>
                  )}
                </div>

                {/* Product Info */}
                <div className="p-4 space-y-3">
                  <div>
                    <h3 className="font-bold text-base group-hover:text-primary transition-colors duration-300">{product.name}</h3>
                    {product.description && (
                      <p className="text-sm text-muted-foreground mt-1 line-clamp-2">{product.description}</p>
                    )}
                  </div>

                  <div className="flex items-center justify-between">
                    <p className="text-xl font-extrabold text-primary">
                      R$ {Number(product.price).toFixed(2)}
                    </p>
                    {product.stock <= 0 && (
                      <span className="text-xs bg-destructive/10 text-destructive px-2 py-1 rounded-full font-medium">
                        Esgotado
                      </span>
                    )}
                  </div>

                  <div className="flex gap-2">
                    <Button
                      onClick={() => handleBuy(product)}
                      disabled={product.stock <= 0}
                      className="flex-1 bg-gradient-gold text-primary-foreground hover:opacity-90 gap-2 font-semibold"
                    >
                      <ShoppingCart size={16} /> Comprar
                    </Button>
                    <Button
                      onClick={handleSchedule}
                      variant="outline"
                      className="border-border text-foreground hover:bg-muted gap-2"
                    >
                      <CalendarDays size={16} />
                    </Button>
                  </div>
                </div>
              </motion.div>
            ))}
          </div>
        )}

        {/* CTA */}
        {products.length > 0 && (
          <motion.div
            initial={{ opacity: 0, y: 25 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ type: "spring", stiffness: 200, damping: 20 }}
            className="mt-8 bg-card rounded-2xl border border-primary/20 p-8 text-center relative overflow-hidden"
          >
            <div className="absolute inset-0 bg-gradient-to-br from-primary/5 via-transparent to-primary/5 pointer-events-none" />
            <div className="relative">
              <h2 className="text-xl font-bold mb-2">Quer agendar um horário?</h2>
              <p className="text-muted-foreground text-sm mb-5">Escolha o melhor horário e garanta sua vaga.</p>
              <motion.div whileHover={{ scale: 1.03 }} whileTap={{ scale: 0.97 }}>
                <Button onClick={handleSchedule} className="bg-gradient-gold text-primary-foreground hover:opacity-90 gap-2 font-semibold px-8 py-5 glow-gold">
                  <CalendarDays size={18} /> Agendar Horário
                </Button>
              </motion.div>
            </div>
          </motion.div>
        )}

        <div className="text-center py-6">
          <p className="text-xs text-muted-foreground">© 2026 {shopName}. Todos os direitos reservados.</p>
        </div>
      </div>
    </div>
  );
};

export default ProductsPage;
