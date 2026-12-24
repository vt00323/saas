import { useState, useEffect } from "react";
import {
  Menu, X, Sun, Moon, CalendarDays, User, Settings, LogOut,
  LayoutDashboard, Scissors, Users, Package, BarChart3, Clock
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { Link } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { useIsAdmin } from "@/hooks/useRole";
import { useTheme } from "@/contexts/ThemeContext";
import { useTenant } from "@/contexts/TenantContext";

const linkClass = "text-sm text-muted-foreground hover:text-foreground transition-colors";
const mobileLinkClass = "flex items-center gap-3 text-sm text-muted-foreground hover:text-foreground transition-colors py-1";
const sectionLabel = "text-[11px] font-semibold uppercase tracking-wider text-muted-foreground/60 mt-3 mb-1";

const Navbar = () => {
  const [isOpen, setIsOpen] = useState(false);
  const { user, roles, signOut, loading: authLoading, isApproved } = useAuth();
  const { isAdmin, loading: roleLoading } = useIsAdmin();
  const { theme, toggleTheme } = useTheme();
  const { slug, clearTenant } = useTenant();
  const isLoading = authLoading || roleLoading;
  const isOwner = roles.includes("owner");
  const hasActiveUser = !!user && isApproved && !isLoading;
  const showGuestNav = !hasActiveUser && !isLoading;

  const close = () => setIsOpen(false);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [isOpen]);

  // Prevent body scroll when mobile menu is open
  useEffect(() => {
    if (isOpen) {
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
  }, [isOpen]);
  const handleSignOut = async () => {
    close();
    clearTenant();
    await signOut();
    window.location.href = "/";
  };

  const clientBasePath = slug ? `/${slug}` : "";
  const clientSchedulePath = slug ? `${clientBasePath}/agendar` : "/selecionar-barbearia";

  const userInitials = user?.user_metadata?.full_name
    ? user.user_metadata.full_name.split(" ").map((w: string) => w[0]).join("").slice(0, 2).toUpperCase()
    : user?.email?.[0]?.toUpperCase() || "?";

  const userName = user?.user_metadata?.full_name || user?.email || "";

  return (
    <nav className="fixed top-0 left-0 right-0 z-50 bg-background/80 backdrop-blur-xl border-b border-border">
      <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between">
        <Link to="/" className="text-xl sm:text-2xl font-extrabold text-gradient-gold whitespace-nowrap">
          OppsEvo SaaS
        </Link>

        {/* Desktop Navigation */}
        <div className="hidden md:flex items-center gap-6">
          {showGuestNav && (
            <>
              <a href="#recursos" className={linkClass}>Recursos</a>
              <a href="#como-funciona" className={linkClass}>Como Funciona</a>
              <a href="#planos" className={linkClass}>Planos</a>
              <a href="#faq" className={linkClass}>FAQ</a>
            </>
          )}

          {hasActiveUser && !isAdmin && (
            <>
              <Link to={clientSchedulePath} className={linkClass}>Agendar</Link>
              <Link to="/meus-agendamentos" className={linkClass}>Meus Agendamentos</Link>
              <Link to="/meu-perfil" className={linkClass}>Meu Perfil</Link>
            </>
          )}

          {hasActiveUser && isAdmin && !isOwner && (
            <>
              <Link to="/admin" className={`${linkClass} font-semibold`}>Dashboard</Link>
              <Link to="/admin/agendamentos" className={linkClass}>Agendamentos</Link>
              <Link to="/admin/barbeiros" className={linkClass}>Profissionais</Link>
              <Link to="/admin/servicos" className={linkClass}>Serviços</Link>
              <Link to="/admin/produtos" className={linkClass}>Produtos</Link>
              <Link to="/admin/relatorios/geral" className={linkClass}>Relatórios</Link>
            </>
          )}

          {hasActiveUser && isOwner && (
            <>
              <Link to="/owner" className={`${linkClass} font-semibold`}>Painel do proprietário</Link>
              <Link to="/owner/tenants" className={linkClass}>Estabelecimentos</Link>
              <Link to="/owner/metricas" className={linkClass}>Métricas</Link>
              <Link to="/owner/planos" className={linkClass}>Planos</Link>
            </>
          )}

          <button
            onClick={toggleTheme}
            className="p-1.5 rounded-lg text-muted-foreground hover:text-foreground hover:bg-secondary transition-colors"
            title={theme === "dark" ? "Modo Claro" : "Modo Escuro"}
          >
            {theme === "dark" ? <Sun size={18} /> : <Moon size={18} />}
          </button>

          {!isLoading && hasActiveUser ? (
            <button onClick={handleSignOut} className={linkClass}>Sair</button>
          ) : !isLoading ? (
            <>
              <Link to="/login" className={linkClass}>Entrar</Link>
              <Link to="/registro" className="px-5 py-2 text-sm font-semibold rounded-lg bg-gradient-gold text-primary-foreground hover:opacity-90 transition-opacity">
                Assinar Plano
              </Link>
            </>
          ) : null}
        </div>

        {/* Mobile toggle */}
        <div className="md:hidden flex items-center gap-2">
          <button
            onClick={toggleTheme}
            className="p-2 rounded-lg text-muted-foreground hover:text-foreground hover:bg-secondary transition-colors"
          >
            {theme === "dark" ? <Sun size={18} /> : <Moon size={18} />}
          </button>
          <button onClick={() => setIsOpen(!isOpen)} className="text-foreground p-1">
            {isOpen ? <X size={24} /> : <Menu size={24} />}
          </button>
        </div>
      </div>

      {/* Mobile Menu */}
      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2, ease: "easeInOut" }}
            className="md:hidden bg-card border-b border-border overflow-hidden"
          >
            <div className="px-6 py-4 flex flex-col gap-1">
              {/* User profile header when logged in */}
              {hasActiveUser && (
                <div className="flex items-center gap-3 pb-3 mb-2 border-b border-border">
                  <div className="w-10 h-10 rounded-full bg-primary/20 flex items-center justify-center text-sm font-bold text-primary">
                    {userInitials}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold truncate">{userName}</p>
                    <p className="text-xs text-muted-foreground">{isOwner ? "Owner" : isAdmin ? "Administrador" : "Cliente"}</p>
                  </div>
                </div>
              )}

              {/* Visitor menu */}
              {showGuestNav && (
                <>
                  <a href="#recursos" className={mobileLinkClass} onClick={close}>Recursos</a>
                  <a href="#como-funciona" className={mobileLinkClass} onClick={close}>Como Funciona</a>
                  <a href="#planos" className={mobileLinkClass} onClick={close}>Planos</a>
                  <a href="#faq" className={mobileLinkClass} onClick={close}>FAQ</a>
                  <div className="border-t border-border my-2" />
                  <Link to="/login" className={mobileLinkClass} onClick={close}>Entrar</Link>
                  <Link to="/registro" className="px-5 py-2.5 text-sm font-semibold rounded-lg bg-gradient-gold text-primary-foreground text-center mt-1" onClick={close}>
                    Assinar Plano
                  </Link>
                </>
              )}

              {/* Client menu */}
              {hasActiveUser && !isAdmin && (
                <>
                  <Link to={clientSchedulePath} className={mobileLinkClass} onClick={close}>
                    <CalendarDays size={16} /> Agendar
                  </Link>
                  <Link to="/meus-agendamentos" className={mobileLinkClass} onClick={close}>
                    <Clock size={16} /> Meus Agendamentos
                  </Link>
                  <div className="border-t border-border my-2" />
                  <p className={sectionLabel}>Conta</p>
                  <Link to="/meu-perfil" className={mobileLinkClass} onClick={close}>
                    <User size={16} /> Meu Perfil
                  </Link>
                  <button onClick={handleSignOut} className={`${mobileLinkClass} text-destructive`}>
                    <LogOut size={16} /> Sair
                  </button>
                </>
              )}

              {/* Admin menu (not owner) */}
              {hasActiveUser && isAdmin && !isOwner && (
                <>
                  <p className={sectionLabel}>Sistema</p>
                  <Link to="/admin" className={mobileLinkClass} onClick={close}>
                    <LayoutDashboard size={16} /> Dashboard
                  </Link>
                  <Link to="/admin/agendamentos" className={mobileLinkClass} onClick={close}>
                    <CalendarDays size={16} /> Agendamentos
                  </Link>
                  <Link to="/admin/barbeiros" className={mobileLinkClass} onClick={close}>
                    <Users size={16} /> Profissionais
                  </Link>
                  <Link to="/admin/servicos" className={mobileLinkClass} onClick={close}>
                    <Scissors size={16} /> Serviços
                  </Link>
                  <Link to="/admin/produtos" className={mobileLinkClass} onClick={close}>
                    <Package size={16} /> Produtos
                  </Link>
                  <Link to="/admin/relatorios/geral" className={mobileLinkClass} onClick={close}>
                    <BarChart3 size={16} /> Relatórios
                  </Link>
                  <div className="border-t border-border my-2" />
                  <p className={sectionLabel}>Conta</p>
                  <Link to="/admin/site" className={mobileLinkClass} onClick={close}>
                    <Settings size={16} /> Configurações
                  </Link>
                  <button onClick={handleSignOut} className={`${mobileLinkClass} text-destructive`}>
                    <LogOut size={16} /> Sair
                  </button>
                </>
              )}

              {/* Owner menu */}
              {hasActiveUser && isOwner && (
                <>
                  <p className={sectionLabel}>Owner Panel</p>
                  <Link to="/owner" className={mobileLinkClass} onClick={close}>
                    <LayoutDashboard size={16} /> Painel Owner
                  </Link>
                  <Link to="/owner/tenants" className={mobileLinkClass} onClick={close}>
                    <Users size={16} /> Tenants
                  </Link>
                  <Link to="/owner/metricas" className={mobileLinkClass} onClick={close}>
                    <BarChart3 size={16} /> Métricas
                  </Link>
                  <Link to="/owner/planos" className={mobileLinkClass} onClick={close}>
                    <Package size={16} /> Planos
                  </Link>
                  <Link to="/owner/configuracoes" className={mobileLinkClass} onClick={close}>
                    <Settings size={16} /> Configurações
                  </Link>
                  <div className="border-t border-border my-2" />
                  <button onClick={handleSignOut} className={`${mobileLinkClass} text-destructive`}>
                    <LogOut size={16} /> Sair
                  </button>
                </>
              )}

              {isLoading && (
                <p className="text-sm text-muted-foreground py-2">Carregando...</p>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </nav>
  );
};

export default Navbar;
