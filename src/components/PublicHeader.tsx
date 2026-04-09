import { useRef, useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { Menu, User, LogOut, CalendarDays, ShoppingBag, Settings, ChevronRight } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { getBarbershopUrl } from "@/lib/barbershopUrls";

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

  const resolvedSlug = slug || localStorage.getItem("tenant_slug") || "";
  const hasActiveUser = !!user && isApproved && !loading;
  const storedShopName = localStorage.getItem("tenant_name")?.trim() || "";
  const resolvedShopName = shopName?.trim() && shopName.trim() !== "Barbearia"
    ? shopName.trim()
    : storedShopName || shopName || "Barbearia";

  const initials = resolvedShopName.split(" ").map(w => w[0]).join("").slice(0, 2).toUpperCase();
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
      <div className="max-w-5xl mx-auto px-4 py-3 relative flex items-center justify-between">
        {/* Left: Hamburger */}
        <button
          onClick={onMenuOpen}
          className="p-2 rounded-lg border border-border hover:bg-secondary/50 transition-colors"
        >
          <Menu size={20} />
        </button>

        {/* Center: Logo + Name (absolutely centered) */}
        <div className="absolute left-1/2 -translate-x-1/2 flex items-center gap-2 min-w-0 max-w-[calc(100vw-140px)] sm:max-w-[420px] md:max-w-[520px]">
          <div className="w-8 h-8 rounded-full bg-primary/20 flex items-center justify-center text-xs font-bold text-primary overflow-hidden shrink-0">
            {logoUrl ? <img src={logoUrl} alt="Logo" className="w-full h-full object-cover" /> : initials}
          </div>
          <span title={resolvedShopName} className="text-base sm:text-lg font-bold truncate text-center min-w-0">
            {resolvedShopName}
          </span>
        </div>

        {/* Right: Profile */}
        <div className="relative" ref={profileRef}>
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
