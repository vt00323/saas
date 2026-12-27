import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { useTheme } from "@/contexts/ThemeContext";
import { useTenant } from "@/contexts/TenantContext";
import { useTenantPlan, ROUTE_FEATURE_MAP } from "@/hooks/useTenantPlan";
import { STAFF_BLOCKED_LABELS } from "@/hooks/useRole";
import { supabase } from "@/integrations/supabase/client";
import {
  Home, CalendarDays, Users, Scissors, ChevronLeft, ChevronRight, ChevronDown,
  Menu, X, LogOut, CreditCard, TrendingUp, Bell, DollarSign, RefreshCw,
  BarChart3, Clock, Lock, History, Settings, UserCircle, MessageCircle, Cake, Sun, Moon, ShoppingBag, Camera, Receipt, Package, UserCheck
} from "lucide-react";
import { cn } from "@/lib/utils";

type MenuItem = {
  icon: React.ElementType;
  label: string;
  path?: string;
  children?: { label: string; path: string }[];
};

const MENU_SCROLL_STORAGE_KEY = "admin_sidebar_scroll";

const menuItems: MenuItem[] = [
  { icon: Home, label: "Dashboard", path: "/admin" },
  { icon: Receipt, label: "Comandas", path: "/admin/comandas" },
  { icon: CalendarDays, label: "Agendamentos", path: "/admin/agendamentos" },
  { icon: TrendingUp, label: "Financeiro", path: "/admin/financeiro" },
  { icon: Bell, label: "Notificações", path: "/admin/notificacoes" },
  { icon: DollarSign, label: "Contas", children: [
    { label: "Contas a Pagar", path: "/admin/contas/pagar" },
    { label: "Contas a Receber", path: "/admin/contas/receber" },
  ]},
  { icon: RefreshCw, label: "Agend. Recorrentes", path: "/admin/agendamentos-recorrentes" },
  { icon: BarChart3, label: "Relatórios", children: [
    { label: "Relatório Geral", path: "/admin/relatorios/geral" },
    { label: "Relatório Financeiro", path: "/admin/relatorios/financeiro" },
  ]},
  { icon: Users, label: "Profissionais", path: "/admin/barbeiros" },
  { icon: UserCheck, label: "Clientes", path: "/admin/clientes" },
  { icon: Cake, label: "Aniversariantes", path: "/admin/aniversariantes" },
  { icon: Scissors, label: "Serviços", path: "/admin/servicos" },
  { icon: Package, label: "Produtos", path: "/admin/produtos" },
  { icon: Clock, label: "Expedientes", path: "/admin/expedientes" },
  { icon: Lock, label: "Bloquear Horários", path: "/admin/bloquear-horarios" },
  { icon: ShoppingBag, label: "Pedidos", path: "/admin/pedidos" },
  { icon: Camera, label: "Galeria", path: "/admin/galeria" },
  { icon: Receipt, label: "Minhas Faturas", path: "/admin/faturas" },
  { icon: CreditCard, label: "Assinatura", path: "/admin/assinatura" },
  { icon: History, label: "Logs de Atividades", path: "/admin/logs" },
  { icon: Settings, label: "Config. Barbearia", path: "/admin/site" },
];

const bottomItems: MenuItem[] = [
  { icon: UserCircle, label: "Minha Conta", path: "/admin/minha-conta" },
];

const AdminSidebar = () => {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [openMenus, setOpenMenus] = useState<string[]>([]);
  const [bottomCollapsed, setBottomCollapsed] = useState(true);
  const [pendingCount, setPendingCount] = useState(0);
  const location = useLocation();
  const navigate = useNavigate();
  const { signOut, isStaff } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const { barbershopId, barbershopName } = useTenant();
  const compact = collapsed && !mobileOpen;
  const { isRouteAllowed } = useTenantPlan();
  const navRef = useRef<HTMLElement | null>(null);
  const windowScrollRef = useRef(0);
  const menuScrollRef = useRef(0);

  const menuIconSize = mobileOpen ? 22 : 20;
  const actionIconSize = mobileOpen ? 22 : 20;
  const indicatorIconSize = mobileOpen ? 16 : 14;

  const readStoredMenuScroll = () => {
    if (typeof window === "undefined") return 0;

    try {
      const rawValue = window.sessionStorage.getItem(MENU_SCROLL_STORAGE_KEY) ?? "0";
      const parsedValue = Number.parseInt(rawValue, 10);
      return Number.isFinite(parsedValue) ? parsedValue : 0;
    } catch {
      return menuScrollRef.current;
    }
  };

  const writeStoredMenuScroll = (value: number) => {
    menuScrollRef.current = value;

    if (typeof window === "undefined") return;

    try {
      window.sessionStorage.setItem(MENU_SCROLL_STORAGE_KEY, String(value));
    } catch {
      // Ignore storage write issues for UI-only preference state.
    }
  };

  const storeMenuScroll = () => {
    if (navRef.current) {
      writeStoredMenuScroll(navRef.current.scrollTop);
    }
  };

  const restoreMenuScroll = () => {
    const storedScroll = readStoredMenuScroll();
    menuScrollRef.current = storedScroll;

    if (navRef.current) {
      navRef.current.scrollTop = storedScroll;
    }
  };

  const closeMobileMenu = () => {
    storeMenuScroll();

    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }

    setMobileOpen(false);
  };

  useEffect(() => {
    if (!mobileOpen) return;

    windowScrollRef.current = window.scrollY;
    document.body.style.position = "fixed";
    document.body.style.top = `-${windowScrollRef.current}px`;
    document.body.style.left = "0";
    document.body.style.right = "0";
    document.body.style.overflow = "hidden";

    return () => {
      document.body.style.position = "";
      document.body.style.top = "";
      document.body.style.left = "";
      document.body.style.right = "";
      document.body.style.overflow = "";
      window.scrollTo(0, windowScrollRef.current);
    };
  }, [mobileOpen]);

  useEffect(() => {
    const desktop = window.matchMedia("(min-width: 768px)");
    const onResize = () => { if (desktop.matches) setMobileOpen(false); };
    const onKeyDown = (event: KeyboardEvent) => { if (event.key === "Escape") closeMobileMenu(); };
    desktop.addEventListener("change", onResize);
    document.addEventListener("keydown", onKeyDown);
    return () => { desktop.removeEventListener("change", onResize); document.removeEventListener("keydown", onKeyDown); };
  }, []);

  useLayoutEffect(() => {
    restoreMenuScroll();

    const frame = window.requestAnimationFrame(() => {
      restoreMenuScroll();
    });

    return () => window.cancelAnimationFrame(frame);
  }, [location.pathname, mobileOpen, openMenus]);

  useEffect(() => {
    if (!barbershopId) return;
    const fetchPending = async () => {
      const { count } = await supabase
        .from("appointments")
        .select("id", { count: "exact", head: true })
        .eq("barbershop_id", barbershopId)
        .eq("status", "pending");
      setPendingCount(count || 0);
    };
    fetchPending();
    const interval = setInterval(fetchPending, 30000);
    return () => clearInterval(interval);
  }, [barbershopId]);

  const isActive = (path: string) => location.pathname === path;
  const toggleSubmenu = (label: string) => {
    storeMenuScroll();
    if (compact) setCollapsed(false);
    setOpenMenus((prev) => prev.includes(label) ? prev.filter((itemLabel) => itemLabel !== label) : [...prev, label]);
  };

  const isBlocked = (path: string) => !!ROUTE_FEATURE_MAP[path] && !isRouteAllowed(path);

  const handleNavClick = (path: string, e: React.MouseEvent) => {
    storeMenuScroll();

    if (isBlocked(path)) {
      e.preventDefault();
      closeMobileMenu();
      navigate("/admin/plano-bloqueado");
      return;
    }

    closeMobileMenu();
  };

  const renderMenuItem = (item: MenuItem) => {
    if (item.children) {
      const isOpen = openMenus.includes(item.label);
      const hasActiveChild = item.children.some((child) => isActive(child.path));
      const allChildrenBlocked = item.children.every((child) => isBlocked(child.path));

      return (
        <div key={item.label}>
          <button
            onClick={() => allChildrenBlocked ? navigate("/admin/plano-bloqueado") : toggleSubmenu(item.label)}
            aria-label={item.label}
            title={compact ? item.label : undefined}
            aria-expanded={!compact && isOpen}
            aria-controls={`admin-submenu-${item.label}`}
            className={cn(
              "w-full flex items-center gap-3 px-3 py-3 md:py-2.5 rounded-lg text-[15px] md:text-sm font-medium transition-colors",
              allChildrenBlocked ? "text-muted-foreground/50 cursor-not-allowed" :
              hasActiveChild ? "text-primary" : "text-muted-foreground hover:bg-secondary hover:text-foreground"
            )}
          >
            <item.icon size={menuIconSize} className="shrink-0" />
            {!compact && (
              <>
                <span className="flex-1 text-left">{item.label}</span>
                {allChildrenBlocked ? (
                  <Lock size={indicatorIconSize} className="text-muted-foreground/40 shrink-0" />
                ) : (
                  <ChevronDown size={indicatorIconSize} className={cn("transition-transform shrink-0", isOpen && "rotate-180")} />
                )}
              </>
            )}
          </button>
          {!compact && isOpen && !allChildrenBlocked && (
            <div id={`admin-submenu-${item.label}`} className="ml-8 space-y-0.5 mt-0.5">
              {item.children.map((child) => {
                const blocked = isBlocked(child.path);
                return (
                  <Link
                    key={child.path}
                    to={blocked ? "#" : child.path}
                    onClick={(e) => handleNavClick(child.path, e)}
                    className={cn(
                      "flex items-center justify-between px-3 py-2.5 md:py-2 rounded-lg text-[15px] md:text-sm transition-colors",
                      blocked ? "text-muted-foreground/50 cursor-not-allowed" :
                      isActive(child.path) ? "text-primary bg-primary/10" : "text-muted-foreground hover:bg-secondary hover:text-foreground"
                    )}
                  >
                    <span>{child.label}</span>
                    {blocked && <Lock size={indicatorIconSize - 2} className="text-muted-foreground/40 shrink-0" />}
                  </Link>
                );
              })}
            </div>
          )}
        </div>
      );
    }

    const blocked = item.path ? isBlocked(item.path) : false;

    return (
      <Link
        key={item.path}
        aria-label={item.label}
        title={compact ? item.label : undefined}
        aria-current={isActive(item.path!) ? "page" : undefined}
        to={blocked ? "#" : item.path!}
        onClick={(e) => item.path && handleNavClick(item.path, e)}
        className={cn(
          "flex items-center gap-3 px-3 py-3 md:py-2.5 rounded-lg text-[15px] md:text-sm font-medium transition-colors",
          blocked ? "text-muted-foreground/50 cursor-not-allowed" :
          isActive(item.path!) ? "bg-primary/10 text-primary" : "text-muted-foreground hover:bg-secondary hover:text-foreground"
        )}
      >
        <item.icon size={menuIconSize} className="shrink-0" />
        {!compact && (
          <>
            <span className="flex-1 min-w-0">{item.label}</span>
            {item.path === "/admin/agendamentos" && pendingCount > 0 && (
              <span className="bg-destructive text-destructive-foreground text-[10px] font-bold px-1.5 py-0.5 rounded-full min-w-[20px] text-center">
                {pendingCount}
              </span>
            )}
            {blocked && <Lock size={indicatorIconSize} className="text-muted-foreground/40 shrink-0" />}
          </>
        )}
      </Link>
    );
  };

  const sidebarContent = (
    <div className="flex flex-col h-full min-h-0">
      <div className="admin-sidebar-heading h-14 px-4 shrink-0 flex items-center justify-between gap-2 border-b border-border">
        {!compact && (
          <span className="min-w-0 truncate text-lg font-extrabold text-primary">Barber Foundry</span>
        )}
        <button aria-label={compact ? "Expandir menu" : "Recolher menu"} title={compact ? "Expandir menu" : "Recolher menu"} onClick={() => setCollapsed(!collapsed)} className="hidden md:flex p-1.5 rounded-lg hover:bg-secondary text-muted-foreground">
          {collapsed ? <ChevronRight size={18} /> : <ChevronLeft size={18} />}
        </button>
        <button aria-label="Fechar menu" onClick={closeMobileMenu} className="md:hidden p-2 rounded-lg hover:bg-secondary text-muted-foreground">
          <X size={20} />
        </button>
      </div>

      <nav ref={navRef} onScroll={storeMenuScroll} aria-label="Menu administrativo" className="flex-1 min-h-0 p-3 space-y-0.5 overflow-y-auto overflow-x-hidden sidebar-scroll">
        {menuItems
          .filter((item) => !isStaff || !STAFF_BLOCKED_LABELS.includes(item.label))
          .map(renderMenuItem)}
      </nav>

      <div className="admin-sidebar-footer shrink-0 border-t border-border max-h-[45dvh] overflow-y-auto overflow-x-hidden">
        {!compact && (
          <button
            onClick={() => setBottomCollapsed(!bottomCollapsed)}
            className="w-full flex items-center justify-between px-6 py-2.5 text-xs font-semibold text-muted-foreground/70 hover:text-muted-foreground transition-colors uppercase tracking-wider"
          >
            <span>Mais opções</span>
            <ChevronDown size={indicatorIconSize} className={cn("transition-transform shrink-0", bottomCollapsed && "-rotate-180")} />
          </button>
        )}
        {(!bottomCollapsed || compact) && (
          <div className="admin-sidebar-actions p-3 pt-0 space-y-0.5">
            <button
              onClick={toggleTheme}
              aria-label={theme === "dark" ? "Modo Claro" : "Modo Escuro"}
              title={compact ? (theme === "dark" ? "Modo Claro" : "Modo Escuro") : undefined}
              className="w-full flex items-center gap-3 px-3 py-3 md:py-2.5 rounded-lg text-[15px] md:text-sm font-medium text-muted-foreground hover:bg-secondary hover:text-foreground transition-colors"
            >
              {theme === "dark" ? <Sun size={actionIconSize} className="shrink-0" /> : <Moon size={actionIconSize} className="shrink-0" />}
              {!compact && <span>{theme === "dark" ? "Modo Claro" : "Modo Escuro"}</span>}
            </button>
            {bottomItems.map(renderMenuItem)}
            <a
              aria-label="Fale Conosco"
              title={compact ? "Fale Conosco" : undefined}
              href="https://wa.me/5500000000000"
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-3 px-3 py-3 md:py-2.5 rounded-lg text-[15px] md:text-sm font-medium text-primary bg-primary/10 hover:bg-primary/15 transition-colors"
            >
              <MessageCircle size={actionIconSize} className="shrink-0" />
              {!compact && <span>Fale Conosco</span>}
            </a>
            <button
              aria-label="Sair"
              title={compact ? "Sair" : undefined}
              onClick={() => {
                closeMobileMenu();
                signOut();
              }}
              className="w-full flex items-center gap-3 px-3 py-3 md:py-2.5 rounded-lg text-[15px] md:text-sm text-muted-foreground hover:bg-destructive/10 hover:text-destructive transition-colors"
            >
              <LogOut size={actionIconSize} className="shrink-0" />
              {!compact && <span>Sair</span>}
            </button>
          </div>
        )}
      </div>
    </div>
  );

  return (
    <>
      <header className="md:hidden fixed top-0 inset-x-0 h-14 z-40 flex items-center gap-3 px-3 bg-card border-b border-border">
        <button aria-label="Abrir menu" aria-expanded={mobileOpen} aria-controls="admin-sidebar" onClick={() => setMobileOpen(true)} className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-border text-primary">
          <Menu size={22} />
        </button>
        <span className="min-w-0 truncate text-sm font-semibold">{barbershopName || "Painel administrativo"}</span>
      </header>
      {mobileOpen && <div className="md:hidden fixed inset-0 z-40 bg-black/50" onClick={closeMobileMenu} />}
      <aside id="admin-sidebar" data-collapsed={compact} className={cn(
        "admin-sidebar fixed top-0 left-0 h-[100dvh] bg-sidebar border-r border-border z-50 transition-all duration-300",
        compact ? "w-[68px]" : "w-64",
        mobileOpen ? "translate-x-0" : "-translate-x-full md:translate-x-0"
      )}>
        {sidebarContent}
      </aside>
      <div className={cn("hidden md:block shrink-0 transition-all duration-300", collapsed ? "w-[68px]" : "w-64")} />
    </>
  );
};

export default AdminSidebar;
