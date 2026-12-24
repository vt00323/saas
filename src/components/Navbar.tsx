import { useState, useEffect } from "react";
import { Menu, X, Sun, Moon, ArrowUpRight } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { Link } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { useIsAdmin } from "@/hooks/useRole";
import { useTheme } from "@/contexts/ThemeContext";
import { useTenant } from "@/contexts/TenantContext";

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

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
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
    <nav className="fixed top-0 left-0 right-0 z-50 bg-background/85 backdrop-blur-md border-b border-border">
      <div className="max-w-7xl mx-auto px-5 sm:px-8 h-16 flex items-center justify-between">
        <Link to="/" className="flex items-center gap-2 group">
          <span className="w-7 h-7 rounded-sm bg-primary flex items-center justify-center text-primary-foreground font-bold text-xs font-mono">BF</span>
          <span className="font-display text-lg tracking-tight">Barber Foundry</span>
        </Link>

        <div className="hidden md:flex items-center gap-8">
          {showGuestNav && (
            <>
              <a href="#recursos" className="text-sm text-muted-foreground hover:text-foreground transition-colors">Recursos</a>
              <a href="#como-funciona" className="text-sm text-muted-foreground hover:text-foreground transition-colors">Como funciona</a>
              <a href="#planos" className="text-sm text-muted-foreground hover:text-foreground transition-colors">Planos</a>
              <a href="#faq" className="text-sm text-muted-foreground hover:text-foreground transition-colors">FAQ</a>
            </>
          )}

          {hasActiveUser && !isAdmin && (
            <>
              <Link to={clientSchedulePath} className="text-sm text-muted-foreground hover:text-foreground transition-colors">Agendar</Link>
              <Link to="/meus-agendamentos" className="text-sm text-muted-foreground hover:text-foreground transition-colors">Agendamentos</Link>
              <Link to="/meu-perfil" className="text-sm text-muted-foreground hover:text-foreground transition-colors">Perfil</Link>
            </>
          )}

          {hasActiveUser && isAdmin && !isOwner && (
            <>
              <Link to="/admin" className="text-sm font-semibold hover:text-primary transition-colors">Painel</Link>
              <Link to="/admin/agendamentos" className="text-sm text-muted-foreground hover:text-foreground transition-colors">Agendamentos</Link>
              <Link to="/admin/servicos" className="text-sm text-muted-foreground hover:text-foreground transition-colors">Serviços</Link>
              <Link to="/admin/relatorios/geral" className="text-sm text-muted-foreground hover:text-foreground transition-colors">Relatórios</Link>
            </>
          )}

          {hasActiveUser && isOwner && (
            <>
              <Link to="/owner" className="text-sm font-semibold hover:text-primary transition-colors">Painel do proprietário</Link>
              <Link to="/owner/tenants" className="text-sm text-muted-foreground hover:text-foreground transition-colors">Estabelecimentos</Link>
              <Link to="/owner/metricas" className="text-sm text-muted-foreground hover:text-foreground transition-colors">Métricas</Link>
            </>
          )}

          <button
            onClick={toggleTheme}
            className="p-1.5 rounded-sm text-muted-foreground hover:text-foreground hover:bg-secondary transition-colors"
            aria-label={theme === "dark" ? "Ativar modo claro" : "Ativar modo escuro"}
          >
            {theme === "dark" ? <Sun size={16} /> : <Moon size={16} />}
          </button>

          {!isLoading && hasActiveUser ? (
            <button onClick={handleSignOut} className="text-sm text-muted-foreground hover:text-foreground transition-colors">Sair</button>
          ) : !isLoading ? (
            <>
              <Link to="/login" className="text-sm text-muted-foreground hover:text-foreground transition-colors">Entrar</Link>
              <Link to="/registro" className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-semibold rounded-sm bg-primary text-primary-foreground hover:opacity-90 transition-opacity">
                Criar conta <ArrowUpRight size={14} />
              </Link>
            </>
          ) : null}
        </div>

        <div className="md:hidden flex items-center gap-2">
          <button onClick={toggleTheme} className="p-2 rounded-sm text-muted-foreground hover:text-foreground hover:bg-secondary transition-colors" aria-label="Alternar tema">
            {theme === "dark" ? <Sun size={16} /> : <Moon size={16} />}
          </button>
          <button onClick={() => setIsOpen(!isOpen)} className="text-foreground p-1" aria-label="Menu">
            {isOpen ? <X size={22} /> : <Menu size={22} />}
          </button>
        </div>
      </div>

      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2, ease: "easeOut" }}
            className="md:hidden bg-card border-b border-border overflow-hidden"
          >
            <div className="px-5 py-5 flex flex-col gap-1">
              {hasActiveUser && (
                <div className="flex items-center gap-3 pb-3 mb-2 border-b border-border">
                  <div className="w-9 h-9 rounded-sm bg-primary/15 flex items-center justify-center text-sm font-bold text-primary font-mono">
                    {userInitials}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold truncate">{userName}</p>
                    <p className="text-xs text-muted-foreground">{isOwner ? "Proprietário" : isAdmin ? "Administrador" : "Cliente"}</p>
                  </div>
                </div>
              )}

              {showGuestNav && (
                <>
                  <a href="#recursos" className="py-2 text-sm text-muted-foreground hover:text-foreground" onClick={close}>Recursos</a>
                  <a href="#como-funciona" className="py-2 text-sm text-muted-foreground hover:text-foreground" onClick={close}>Como funciona</a>
                  <a href="#planos" className="py-2 text-sm text-muted-foreground hover:text-foreground" onClick={close}>Planos</a>
                  <a href="#faq" className="py-2 text-sm text-muted-foreground hover:text-foreground" onClick={close}>FAQ</a>
                  <div className="border-t border-border my-2" />
                  <Link to="/login" className="py-2 text-sm text-muted-foreground hover:text-foreground" onClick={close}>Entrar</Link>
                  <Link to="/registro" className="mt-1 px-4 py-2.5 text-sm font-semibold rounded-sm bg-primary text-primary-foreground text-center" onClick={close}>
                    Criar conta
                  </Link>
                </>
              )}

              {hasActiveUser && !isAdmin && (
                <>
                  <Link to={clientSchedulePath} className="py-2 text-sm text-muted-foreground hover:text-foreground" onClick={close}>Agendar</Link>
                  <Link to="/meus-agendamentos" className="py-2 text-sm text-muted-foreground hover:text-foreground" onClick={close}>Meus agendamentos</Link>
                  <div className="border-t border-border my-2" />
                  <Link to="/meu-perfil" className="py-2 text-sm text-muted-foreground hover:text-foreground" onClick={close}>Perfil</Link>
                  <button onClick={handleSignOut} className="py-2 text-sm text-destructive text-left">Sair</button>
                </>
              )}

              {hasActiveUser && isAdmin && !isOwner && (
                <>
                  <p className="text-[10px] font-mono uppercase tracking-widest text-muted-foreground/60 mt-2 mb-1">Sistema</p>
                  <Link to="/admin" className="py-2 text-sm text-muted-foreground hover:text-foreground" onClick={close}>Painel</Link>
                  <Link to="/admin/agendamentos" className="py-2 text-sm text-muted-foreground hover:text-foreground" onClick={close}>Agendamentos</Link>
                  <Link to="/admin/servicos" className="py-2 text-sm text-muted-foreground hover:text-foreground" onClick={close}>Serviços</Link>
                  <Link to="/admin/produtos" className="py-2 text-sm text-muted-foreground hover:text-foreground" onClick={close}>Produtos</Link>
                  <Link to="/admin/relatorios/geral" className="py-2 text-sm text-muted-foreground hover:text-foreground" onClick={close}>Relatórios</Link>
                  <div className="border-t border-border my-2" />
                  <Link to="/admin/site" className="py-2 text-sm text-muted-foreground hover:text-foreground" onClick={close}>Configurações</Link>
                  <button onClick={handleSignOut} className="py-2 text-sm text-destructive text-left">Sair</button>
                </>
              )}

              {hasActiveUser && isOwner && (
                <>
                  <p className="text-[10px] font-mono uppercase tracking-widest text-muted-foreground/60 mt-2 mb-1">Owner</p>
                  <Link to="/owner" className="py-2 text-sm text-muted-foreground hover:text-foreground" onClick={close}>Painel do proprietário</Link>
                  <Link to="/owner/tenants" className="py-2 text-sm text-muted-foreground hover:text-foreground" onClick={close}>Estabelecimentos</Link>
                  <Link to="/owner/metricas" className="py-2 text-sm text-muted-foreground hover:text-foreground" onClick={close}>Métricas</Link>
                  <Link to="/owner/planos" className="py-2 text-sm text-muted-foreground hover:text-foreground" onClick={close}>Planos</Link>
                  <div className="border-t border-border my-2" />
                  <button onClick={handleSignOut} className="py-2 text-sm text-destructive text-left">Sair</button>
                </>
              )}

              {isLoading && <p className="text-sm text-muted-foreground py-2">Carregando...</p>}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </nav>
  );
};

export default Navbar;
