import { useState, useEffect, useMemo, useRef, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Camera, ChevronLeft, ChevronRight, X, Star } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { motion } from "framer-motion";
import BeforeAfterSlider from "./BeforeAfterSlider";

// Lazy loading hook using Intersection Observer
function useLazyLoad() {
  const [visibleIds, setVisibleIds] = useState<Set<string>>(new Set());
  const observerRef = useRef<IntersectionObserver | null>(null);

  const observe = useCallback((el: HTMLElement | null, id: string) => {
    if (!el) return;
    if (!observerRef.current) {
      observerRef.current = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            if (entry.isIntersecting) {
              const photoId = entry.target.getAttribute("data-photo-id");
              if (photoId) {
                setVisibleIds((prev) => new Set(prev).add(photoId));
                observerRef.current?.unobserve(entry.target);
              }
            }
          });
        },
        { rootMargin: "200px" }
      );
    }
    el.setAttribute("data-photo-id", id);
    observerRef.current.observe(el);
  }, []);

  useEffect(() => {
    return () => observerRef.current?.disconnect();
  }, []);

  return { visibleIds, observe };
}

const CATEGORIES = ["Degradê", "Social", "Barba", "Freestyle", "Coloração", "Outro"];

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
  is_active: boolean;
  order_index: number;
  created_at: string;
  barber_name?: string;
  service_name?: string;
};

interface PublicGalleryProps {
  barbershopId: string;
}

const PublicGallery = ({ barbershopId }: PublicGalleryProps) => {
  const [photos, setPhotos] = useState<GalleryPhoto[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<string>("all");
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);

  useEffect(() => {
    const fetch = async () => {
      const [photosRes, barbersRes, servicesRes] = await Promise.all([
        supabase
          .from("gallery_photos")
          .select("*")
          .eq("barbershop_id", barbershopId)
          .eq("is_active", true)
          .order("order_index", { ascending: true })
          .order("created_at", { ascending: false }),
        supabase.from("barbers").select("id, name").eq("barbershop_id", barbershopId),
        supabase.from("services").select("id, name").eq("barbershop_id", barbershopId),
      ]);

      const barberMap = Object.fromEntries((barbersRes.data || []).map(b => [b.id, b.name]));
      const serviceMap = Object.fromEntries((servicesRes.data || []).map(s => [s.id, s.name]));

      const mapped: GalleryPhoto[] = (photosRes.data || []).map((p: any) => ({
        ...p,
        tags: p.tags || [],
        barber_name: p.barber_id ? barberMap[p.barber_id] : undefined,
        service_name: p.service_id ? serviceMap[p.service_id] : undefined,
      }));

      setPhotos(mapped);
      setLoading(false);
    };
    fetch();
  }, [barbershopId]);

  // Build filter options
  const { visibleIds, observe } = useLazyLoad();

  const barberFilters = useMemo(() => {
    const unique = new Map<string, string>();
    photos.forEach(p => { if (p.barber_id && p.barber_name) unique.set(p.barber_id, p.barber_name); });
    return Array.from(unique, ([id, name]) => ({ id, name }));
  }, [photos]);

  const categoryFilters = useMemo(() => {
    const unique = new Set<string>();
    photos.forEach(p => { if (p.category) unique.add(p.category); });
    return Array.from(unique);
  }, [photos]);

  const filtered = useMemo(() => {
    if (filter === "all") return photos;
    if (filter === "featured") return photos.filter(p => p.is_featured);
    if (filter.startsWith("barber:")) return photos.filter(p => p.barber_id === filter.replace("barber:", ""));
    if (filter.startsWith("cat:")) return photos.filter(p => p.category === filter.replace("cat:", ""));
    return photos;
  }, [photos, filter]);

  const selectedPhoto = selectedIndex !== null ? filtered[selectedIndex] : null;

  if (loading) {
    return (
      <div className="bg-card rounded-xl border border-border p-6">
        <div className="flex items-center gap-2 mb-5">
          <Camera size={20} className="text-primary" />
          <h2 className="text-lg font-bold">Nossos Trabalhos</h2>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
          {[...Array(6)].map((_, i) => (
            <Skeleton key={i} className="aspect-square rounded-lg" />
          ))}
        </div>
      </div>
    );
  }

  if (photos.length === 0) return null;

  return (
    <motion.div
      id="galeria"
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
          <Camera size={20} className="text-primary group-hover:scale-110 transition-transform duration-300" />
        </motion.div>
        <h2 className="text-lg font-bold group-hover:text-primary transition-colors duration-300">Nossos Trabalhos</h2>
      </div>

      {/* Filters */}
      {(barberFilters.length > 0 || categoryFilters.length > 0) && (
        <div className="flex flex-wrap gap-2 mb-4">
          <button
            onClick={() => setFilter("all")}
            className={`px-3 py-1 rounded-full text-xs font-medium transition-colors ${filter === "all" ? "bg-primary text-primary-foreground" : "bg-secondary text-muted-foreground hover:bg-secondary/80"}`}
          >
            Todos
          </button>
          {photos.some(p => p.is_featured) && (
            <button
              onClick={() => setFilter("featured")}
              className={`px-3 py-1 rounded-full text-xs font-medium transition-colors flex items-center gap-1 ${filter === "featured" ? "bg-primary text-primary-foreground" : "bg-secondary text-muted-foreground hover:bg-secondary/80"}`}
            >
              <Star size={12} /> Destaques
            </button>
          )}
          {barberFilters.map(b => (
            <button
              key={b.id}
              onClick={() => setFilter(`barber:${b.id}`)}
              className={`px-3 py-1 rounded-full text-xs font-medium transition-colors ${filter === `barber:${b.id}` ? "bg-primary text-primary-foreground" : "bg-secondary text-muted-foreground hover:bg-secondary/80"}`}
            >
              {b.name}
            </button>
          ))}
          {categoryFilters.map(c => (
            <button
              key={c}
              onClick={() => setFilter(`cat:${c}`)}
              className={`px-3 py-1 rounded-full text-xs font-medium transition-colors ${filter === `cat:${c}` ? "bg-primary text-primary-foreground" : "bg-secondary text-muted-foreground hover:bg-secondary/80"}`}
            >
              {c}
            </button>
          ))}
        </div>
      )}

      {/* Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
        {filtered.map((photo, idx) => {
          const isVisible = visibleIds.has(photo.id);
          return (
          <motion.div
            key={photo.id}
            ref={(el) => observe(el, photo.id)}
            initial={{ opacity: 0, y: 25 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ delay: Math.min(idx * 0.06, 0.5), type: "spring", stiffness: 200, damping: 20 }}
            whileHover={{
              y: -6,
              scale: 1.03,
              transition: { type: "spring", stiffness: 400, damping: 15 },
            }}
            whileTap={{ scale: 0.98 }}
            className="relative rounded-xl overflow-hidden border border-border cursor-pointer group hover:border-primary/40 hover:shadow-[0_16px_48px_-12px_hsl(var(--primary)/0.12)] transition-all duration-300"
            onClick={() => setSelectedIndex(idx)}
          >
            {photo.is_before_after && photo.before_image_url && photo.after_image_url ? (
              <BeforeAfterSlider beforeImage={photo.before_image_url} afterImage={photo.after_image_url} />
            ) : isVisible ? (
              <img
                src={photo.photo_url}
                alt={photo.caption || "Trabalho realizado"}
                className="w-full aspect-square object-cover group-hover:scale-105 transition-transform duration-300"
                loading="lazy"
              />
            ) : (
              <div className="w-full aspect-square bg-muted animate-pulse" />
            )}
            {photo.is_featured && (
              <span className="absolute top-1.5 left-1.5 bg-primary text-primary-foreground text-[10px] font-bold px-1.5 py-0.5 rounded flex items-center gap-0.5 pointer-events-none">
                <Star size={10} /> Destaque
              </span>
            )}
            {(photo.cut_name || photo.caption || photo.barber_name) && (
              <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/70 to-transparent px-2 py-1.5 pointer-events-none">
                <p className="text-xs font-medium truncate text-white">{photo.cut_name || photo.caption}</p>
                {photo.barber_name && <p className="text-[10px] text-white/70 truncate">por {photo.barber_name}</p>}
              </div>
            )}
          </motion.div>
          );
        })}
      </div>

      {filtered.length === 0 && (
        <p className="text-sm text-muted-foreground text-center py-4">Nenhuma foto nesta categoria.</p>
      )}

      {/* Lightbox */}
      <Dialog open={selectedIndex !== null} onOpenChange={(o) => !o && setSelectedIndex(null)}>
        <DialogContent className="max-w-3xl w-[95vw] max-h-[90vh] p-0 overflow-hidden rounded-xl [&>button]:hidden animate-scale-in data-[state=closed]:animate-scale-out">
          {selectedPhoto && (
            <div className="flex flex-col">
              <div className="relative bg-black flex items-center justify-center min-h-[300px] rounded-t-xl">
                <Button
                  variant="ghost"
                  size="icon"
                  className="absolute top-2 right-2 z-10 bg-black/60 hover:bg-black/80 text-white rounded-full"
                  onClick={() => setSelectedIndex(null)}
                >
                  <X size={20} />
                </Button>
                {selectedPhoto.is_before_after && selectedPhoto.before_image_url && selectedPhoto.after_image_url ? (
                  <div className="w-full max-w-lg mx-auto p-4">
                    <BeforeAfterSlider beforeImage={selectedPhoto.before_image_url} afterImage={selectedPhoto.after_image_url} />
                  </div>
                ) : (
                  <img
                    src={selectedPhoto.photo_url}
                    alt={selectedPhoto.caption || ""}
                    className="max-h-[60vh] w-auto object-contain"
                  />
                )}

                {/* Navigation */}
                {filtered.length > 1 && (
                  <>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="absolute left-2 top-1/2 -translate-y-1/2 bg-background/50 hover:bg-background/80 rounded-full"
                      onClick={(e) => { e.stopPropagation(); setSelectedIndex(prev => prev !== null ? (prev - 1 + filtered.length) % filtered.length : 0); }}
                    >
                      <ChevronLeft size={20} />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="absolute right-2 top-1/2 -translate-y-1/2 bg-background/50 hover:bg-background/80 rounded-full"
                      onClick={(e) => { e.stopPropagation(); setSelectedIndex(prev => prev !== null ? (prev + 1) % filtered.length : 0); }}
                    >
                      <ChevronRight size={20} />
                    </Button>
                  </>
                )}
              </div>

              {/* Info */}
              <div className="p-4 space-y-2">
                {selectedPhoto.cut_name && (
                  <p className="text-base font-bold">{selectedPhoto.cut_name}</p>
                )}
                <div className="flex items-center gap-3">
                  {selectedPhoto.barber_name && (
                    <div className="flex items-center gap-2">
                      <div className="w-8 h-8 rounded-full bg-primary/20 flex items-center justify-center text-primary text-xs font-bold">
                        {selectedPhoto.barber_name.split(" ").map(w => w[0]).join("").slice(0, 2).toUpperCase()}
                      </div>
                      <span className="font-medium text-sm">{selectedPhoto.barber_name}</span>
                    </div>
                  )}
                  {selectedPhoto.service_name && (
                    <span className="text-xs text-muted-foreground bg-secondary px-2 py-0.5 rounded">{selectedPhoto.service_name}</span>
                  )}
                  {selectedPhoto.category && (
                    <span className="text-xs text-muted-foreground bg-secondary px-2 py-0.5 rounded">{selectedPhoto.category}</span>
                  )}
                </div>
                {selectedPhoto.description && <p className="text-sm text-muted-foreground">{selectedPhoto.description}</p>}
                {selectedPhoto.tags && selectedPhoto.tags.length > 0 && (
                  <div className="flex flex-wrap gap-1">
                    {selectedPhoto.tags.map(tag => (
                      <span key={tag} className="text-xs bg-secondary/80 text-muted-foreground px-2 py-0.5 rounded-full">#{tag}</span>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </motion.div>
  );
};

export default PublicGallery;
