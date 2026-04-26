import { useRef, useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { Menu, User, LogOut, CalendarDays, ShoppingBag, Settings, ChevronRight } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { getBarbershopUrl } from "@/lib/barbershopUrls";
import { LogoImage } from "@/components/LogoImage";
import { safeStorage } from "@/lib/sanitize";


interface PublicHeaderProps {
  shopName: string;
  logoUrl: string | null;
  onMenuOpen: () => void;
  slug?: string;
}

const PublicHeader = ({ shopName, logoUrl, onMenuOpen, slug }: PublicHeaderProps) => {
  const navigate = useNavigate();
  const { user, signOut, loading, isApproved } = useAuth();
  const [profileOpen, setProfileOpen] = useState(false);
  const [profileData, setProfileData] = useState<{ full_name: string; phone: string | null } | null>(null);
  const profileRef = useRef<HTMLDivElement>(null);

  const resolvedSlug = slug || safeStorage.getItem("tenant_slug") || "";
  const hasActiveUser = !!user && isApproved && !loading;
  const storedShopName = safeStorage.getItem("tenant_name")?.trim() || "";
  const resolvedShopName = shopName?.trim() && shopName.trim() !== "Barbearia"
    ? shopName.trim()
    : storedShopName || shopName || "Barbearia";

  const userInitials = profileData?.full_name
    ? profileData.full_name.split(" ").map(w => w[0]).join("").slice(0, 2).toUpperCase()
    : user?.email?.[0]?.toUpperCase() || "?";


  // Fetch profile data
  useEffect(() => {
    if (!hasActiveUser || !user) {
      setProfileData(null);
      setProfileOpen(false);
      return;
    }

    import("@/integrations/supabase/client").then(({ supabase }) => {
      supabase.from("profiles").select("full_name, phone").eq("user_id", user.id).single().then(({ data }) => {
        if (data) setProfileData(data);
      });
    });
  }, [hasActiveUser, user]);

  // Close profile dropdown on outside click
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (profileRef.current && !profileRef.current.contains(e.target as Node)) setProfileOpen(false);
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  const handleLogout = async () => {
    setProfileOpen(false);
    await signOut();
    if (resolvedSlug) {
      window.location.href = getBarbershopUrl(resolvedSlug);
    } else {
      window.location.href = "/";
    }
  };

  return (
    <header className="sticky top-0 z-50 bg-card/90 backdrop-blur-xl border-b border-border">
      <div className="max-w-5xl mx-auto px-4 py-3 flex items-center gap-4">
        {/* Left: Hamburger */}
        <button
          onClick={onMenuOpen}
          className="p-2 rounded-lg border border-border hover:bg-secondary/50 transition-colors shrink-0"
        >
          <Menu size={20} />
        </button>

        {/* Center: Logo + Name (Flexible center) */}
        <div className="flex-1 flex items-center justify-center min-w-0">
          <div className="flex items-center gap-2 max-w-full">
            <LogoImage 
              src={logoUrl || undefined} 
              alt={resolvedShopName} 
              className="rounded-full"
              containerClassName="w-8 h-8 shrink-0"
              fallbackText={resolvedShopName}
            />
            <span title={resolvedShopName} className="text-base sm:text-lg font-bold truncate text-center">
              {resolvedShopName}
            </span>
          </div>
        </div>

        {/* Right: Profile */}
        <div className="relative shrink-0" ref={profileRef}>
          <button
            onClick={() => {
              if (hasActiveUser) setProfileOpen(!profileOpen);
              else navigate(`/login?redirect=${resolvedSlug ? `/${resolvedSlug}` : "/"}`);
            }}
            className="w-9 h-9 rounded-full bg-primary/20 border border-border flex items-center justify-center text-sm font-bold text-primary hover:bg-primary/30 transition-colors"
          >
            {hasActiveUser ? userInitials : <User size={16} />}
          </button>

          <AnimatePresence>
            {profileOpen && hasActiveUser && user && (
              <motion.div
                initial={{ opacity: 0, y: 8, scale: 0.95 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 8, scale: 0.95 }}
                transition={{ duration: 0.15 }}
                className="absolute right-0 top-12 w-64 bg-card border border-border rounded-xl shadow-xl z-50 overflow-hidden"
              >
                <div className="p-4 border-b border-border">
                  <p className="font-semibold text-sm truncate">{profileData?.full_name || "Usuário"}</p>
                  <p className="text-xs text-muted-foreground truncate">{user.email}</p>
                  {profileData?.phone && (
                    <p className="text-xs text-muted-foreground mt-0.5">{profileData.phone}</p>
                  )}
                </div>
                <div className="py-1">
                  <button
                    onClick={() => { setProfileOpen(false); navigate("/meus-agendamentos"); }}
                    className="w-full flex items-center gap-3 px-4 py-2.5 text-sm text-foreground hover:bg-secondary/50 transition-colors"
                  >
                    <CalendarDays size={16} className="text-muted-foreground" />
                    Meus Agendamentos
                    <ChevronRight size={14} className="ml-auto text-muted-foreground" />
                  </button>
                  <button
                    onClick={() => { setProfileOpen(false); navigate("/minhas-compras"); }}
                    className="w-full flex items-center gap-3 px-4 py-2.5 text-sm text-foreground hover:bg-secondary/50 transition-colors"
                  >
                    <ShoppingBag size={16} className="text-muted-foreground" />
                    Minhas Compras
                    <ChevronRight size={14} className="ml-auto text-muted-foreground" />
                  </button>
                  <button
                    onClick={() => { setProfileOpen(false); navigate("/meu-perfil"); }}
                    className="w-full flex items-center gap-3 px-4 py-2.5 text-sm text-foreground hover:bg-secondary/50 transition-colors"
                  >
                    <Settings size={16} className="text-muted-foreground" />
                    Configurações
                    <ChevronRight size={14} className="ml-auto text-muted-foreground" />
                  </button>
                </div>
                <div className="border-t border-border py-1">
                  <button
                    onClick={handleLogout}
                    className="w-full flex items-center gap-3 px-4 py-2.5 text-sm text-destructive hover:bg-destructive/10 transition-colors"
                  >
                    <LogOut size={16} />
                    Sair
                  </button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </header>
  );
};

export default PublicHeader;
