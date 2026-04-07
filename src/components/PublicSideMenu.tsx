import { useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { useTheme } from "@/contexts/ThemeContext";
import { X, CalendarDays, ShoppingBag, User, LogOut, Sun, Moon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { motion, AnimatePresence } from "framer-motion";
import { ReactNode, useEffect } from "react";
import { getBarbershopUrl } from "@/lib/barbershopUrls";

export interface MenuItem {
  label: string;
  icon: ReactNode;
  onClick: () => void;
  className?: string;
}

interface PublicSideMenuProps {
  open: boolean;
  onClose: () => void;
  shopName: string;
  logoUrl: string | null;
  menuItems: MenuItem[];
  slug?: string;
}

const PublicSideMenu = ({ open, onClose, shopName, logoUrl, menuItems, slug }: PublicSideMenuProps) => {
  const navigate = useNavigate();
  const { user, signOut, loading, isApproved } = useAuth();
  const { theme, toggleTheme } = useTheme();

  const resolvedSlug = slug || localStorage.getItem("tenant_slug") || "";

  // Prevent body scroll when menu is open
  useEffect(() => {
    if (open) {
      const scrollY = window.scrollY;
      document.body.style.position = "fixed";
      document.body.style.top = `-${scrollY}px`;
      document.body.style.left = "0";
      document.body.style.right = "0";
      document.body.style.overflow = "hidden";
      return () => {
        document.body.style.position = "";
        document.body.style.top = "";
        document.body.style.left = "";
        document.body.style.right = "";
        document.body.style.overflow = "";
        window.scrollTo(0, scrollY);
      };
    }
  }, [open]);
  const initials = shopName.split(" ").map(w => w[0]).join("").slice(0, 2).toUpperCase();
  const hasActiveUser = !!user && isApproved && !loading;

  const handleLogout = async () => {
    onClose();
    await signOut();
    if (resolvedSlug) {
      window.location.href = getBarbershopUrl(resolvedSlug);
    } else {
      window.location.href = "/";
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <>
          <motion.div
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/60 z-50"
            onClick={onClose}
          />
          <motion.div
            initial={{ x: "-100%" }} animate={{ x: 0 }} exit={{ x: "-100%" }}
            transition={{ type: "tween", duration: 0.25 }}
            className="fixed top-0 left-0 bottom-0 w-72 bg-card border-r border-border z-50 flex flex-col"
          >
            {/* Header */}
            <div className="p-5 border-b border-border flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-full bg-primary/20 flex items-center justify-center text-xs font-bold text-primary overflow-hidden">
                  {logoUrl ? <img src={logoUrl} alt="Logo" className="w-full h-full object-cover" /> : initials}
                </div>
                <span className="font-bold">{shopName}</span>
              </div>
              <button onClick={onClose} className="p-1 rounded-lg hover:bg-secondary/50">
                <X size={20} />
              </button>
            </div>

            {/* Navigation */}
            <nav className="p-4 space-y-1 flex-1 overflow-y-auto">
              {menuItems.map((item, i) => (
                <button
                  key={i}
                  onClick={() => { onClose(); item.onClick(); }}
                  className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium hover:bg-secondary/50 transition-colors ${item.className || ""}`}
                >
                  {item.icon}
                  {item.label}
                </button>
              ))}

              {hasActiveUser ? (
                <>
                  <div className="border-t border-border my-3" />
                  <button
                    onClick={() => { onClose(); navigate("/meus-agendamentos"); }}
                    className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium hover:bg-secondary/50 transition-colors"
                  >
                    <CalendarDays size={18} className="text-muted-foreground" />
                    Meus Agendamentos
                  </button>
                  <button
                    onClick={() => { onClose(); navigate("/minhas-compras"); }}
                    className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium hover:bg-secondary/50 transition-colors"
                  >
                    <ShoppingBag size={18} className="text-muted-foreground" />
                    Minhas Compras
                  </button>
                  <button
                    onClick={() => { onClose(); navigate("/meu-perfil"); }}
                    className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium hover:bg-secondary/50 transition-colors"
                  >
                    <User size={18} className="text-muted-foreground" />
                    Meu Perfil
                  </button>
                  <button
                    onClick={handleLogout}
                    className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium text-destructive hover:bg-destructive/10 transition-colors"
                  >
                    <LogOut size={18} />
                    Sair
                  </button>
                </>
              ) : (
                <>
                  <div className="border-t border-border my-3" />
                  <Button
                    onClick={() => { onClose(); navigate(`/login?redirect=${resolvedSlug ? `/${resolvedSlug}` : "/"}`); }}
                    variant="outline"
                    className="w-full"
                  >
                    Entrar / Criar Conta
                  </Button>
                </>
              )}
            </nav>

            {/* Footer: Theme toggle */}
            <div className="p-4 border-t border-border">
              <button
                onClick={toggleTheme}
                className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium hover:bg-secondary/50 transition-colors"
              >
                {theme === "dark" ? <Sun size={18} className="text-yellow-500" /> : <Moon size={18} className="text-muted-foreground" />}
                {theme === "dark" ? "Modo Claro" : "Modo Escuro"}
              </button>
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
};

export default PublicSideMenu;
