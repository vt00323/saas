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
  BarChart3, Clock, Lock, History, Settings, UserCircle, MessageCircle, Cake, Sun, Moon, ShoppingBag, Camera, Receipt
} from "lucide-react";
import { cn } from "@/lib/utils";

type MenuItem = {
  icon: React.ElementType;
  label: string;
  path?: string;
  children?: { label: string; path: string }[];
};

const MENU_SCROLL_STORAGE_KEY = "admin_sidebar_scroll";

const menuGroups = [
  {
    label: "Principal",
    items: [
      { icon: Home, label: "Dashboard", path: "/admin" },
      { icon: CalendarDays, label: "Agendamentos", path: "/admin/agendamentos" },
      { icon: CreditCard, label: "Comandas", path: "/admin/comandas" },
      { icon: RefreshCw, label: "Agend. Recorrentes", path: "/admin/agendamentos-recorrentes" },
    ]
  },
  {
    label: "Gestão",
    items: [
      { icon: Users, label: "Clientes", path: "/admin/clientes" },
      { icon: Users, label: "Profissionais", path: "/admin/barbeiros" },
      { icon: Scissors, label: "Serviços", path: "/admin/servicos" },
      { icon: CreditCard, label: "Produtos", path: "/admin/produtos" },
      { icon: Clock, label: "Expedientes", path: "/admin/expedientes" },
      { icon: Lock, label: "Bloquear Horários", path: "/admin/bloquear-horarios" },
      { icon: Camera, label: "Galeria", path: "/admin/galeria" },
    ]
  },
  {
    label: "Financeiro",
    items: [
      { icon: TrendingUp, label: "Resumo", path: "/admin/financeiro" },
      { icon: DollarSign, label: "Contas", children: [
        { label: "Contas a Pagar", path: "/admin/contas/pagar" },
        { label: "Contas a Receber", path: "/admin/contas/receber" },
      ]},
      { icon: BarChart3, label: "Relatórios", children: [
        { label: "Relatório Geral", path: "/admin/relatorios/geral" },
        { label: "Relatório Financeiro", path: "/admin/relatorios/financeiro" },
      ]},
      { icon: Receipt, label: "Minhas Faturas", path: "/admin/faturas" },
    ]
  },
  {
    label: "Sistema",
    items: [
      { icon: Bell, label: "Notificações", path: "/admin/notificacoes" },
      { icon: ShoppingBag, label: "Pedidos", path: "/admin/pedidos" },
      { icon: Cake, label: "Aniversariantes", path: "/admin/aniversariantes" },
      { icon: History, label: "Logs", path: "/admin/logs" },
      { icon: CreditCard, label: "Assinatura", path: "/admin/assinatura" },
      { icon: Settings, label: "Página & Site", path: "/admin/site" },
    ]
  }
];

const bottomItems: MenuItem[] = [
  { icon: UserCircle, label: "Perfil Público", path: "/admin/minha-conta" },
  { icon: Settings, label: "Config. Conta", path: "/admin/configuracao-conta" },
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
  const { barbershopId } = useTenant();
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
            className={cn(
              "w-full flex items-center gap-3 px-3 py-3 md:py-2.5 rounded-lg text-[15px] md:text-sm font-medium transition-colors",
              allChildrenBlocked ? "text-muted-foreground/50 cursor-not-allowed" :
              hasActiveChild ? "text-primary" : "text-muted-foreground hover:bg-secondary hover:text-foreground"
            )}
          >
            <item.icon size={menuIconSize} className="shrink-0" />
            {!collapsed && (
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
          {!collapsed && isOpen && !allChildrenBlocked && (
            <div className="ml-8 space-y-0.5 mt-0.5">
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
        to={blocked ? "#" : item.path!}
        onClick={(e) => item.path && handleNavClick(item.path, e)}
        className={cn(
          "flex items-center gap-3 px-3 py-3 md:py-2.5 rounded-lg text-[15px] md:text-sm font-medium transition-colors",
          blocked ? "text-muted-foreground/50 cursor-not-allowed" :
          isActive(item.path!) ? "bg-primary/10 text-primary" : "text-muted-foreground hover:bg-secondary hover:text-foreground"
        )}
      >
        <item.icon size={menuIconSize} className="shrink-0" />
        {!collapsed && (
          <>
            <span className="flex-1">{item.label}</span>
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

  const SidebarContent = () => (
    <div className="flex flex-col h-full">
      <div className="p-4 flex items-center justify-between border-b border-border">
        {!collapsed && (
          <span className="text-xl font-extrabold text-gradient-gold">OppsEvo SaaS</span>
        )}
        <button onClick={() => setCollapsed(!collapsed)} className="hidden md:flex p-1.5 rounded-lg hover:bg-secondary text-muted-foreground">
          {collapsed ? <ChevronRight size={18} /> : <ChevronLeft size={18} />}
        </button>
        <button onClick={closeMobileMenu} className="md:hidden p-2 rounded-lg hover:bg-secondary text-muted-foreground">
          <X size={20} />
        </button>
      </div>

      <nav ref={navRef} onScroll={storeMenuScroll} className="flex-1 p-3 pr-2 space-y-0.5 overflow-y-auto sidebar-scroll">
        {menuGroups.map((group) => (
          <div key={group.label} className="mb-4">
            {!collapsed && (
              <h3 className="px-3 mb-2 text-[10px] font-bold uppercase tracking-widest text-muted-foreground/50">
                {group.label}
              </h3>
            )}
            <div className="space-y-0.5">
              {group.items
                .filter((item) => !isStaff || !STAFF_BLOCKED_LABELS.includes(item.label))
                .map(renderMenuItem)}
            </div>
          </div>
        ))}
      </nav>

      <div className="border-t border-border">
        {!collapsed && (
          <button
            onClick={() => setBottomCollapsed(!bottomCollapsed)}
            className="w-full flex items-center justify-between px-6 py-2.5 text-xs font-semibold text-muted-foreground/70 hover:text-muted-foreground transition-colors uppercase tracking-wider"
          >
            <span>Mais opções</span>
            <ChevronDown size={indicatorIconSize} className={cn("transition-transform shrink-0", bottomCollapsed && "-rotate-180")} />
          </button>
        )}
        {(!bottomCollapsed || collapsed) && (
          <div className="p-3 pt-0 space-y-0.5">
            <button
              onClick={toggleTheme}
              className="w-full flex items-center gap-3 px-3 py-3 md:py-2.5 rounded-lg text-[15px] md:text-sm font-medium text-muted-foreground hover:bg-secondary hover:text-foreground transition-colors"
            >
              {theme === "dark" ? <Sun size={actionIconSize} className="shrink-0" /> : <Moon size={actionIconSize} className="shrink-0" />}
              {!collapsed && <span>{theme === "dark" ? "Modo Claro" : "Modo Escuro"}</span>}
            </button>
            {bottomItems.map(renderMenuItem)}
            <a
              href="https://wa.me/5500000000000"
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-3 px-3 py-3 md:py-2.5 rounded-lg text-[15px] md:text-sm font-medium text-primary bg-primary/10 hover:bg-primary/15 transition-colors"
            >
              <MessageCircle size={actionIconSize} className="shrink-0" />
              {!collapsed && <span>Fale Conosco</span>}
            </a>
            <Link
              to="/"
              className="flex items-center gap-3 px-3 py-3 md:py-2.5 rounded-lg text-[15px] md:text-sm text-muted-foreground hover:bg-secondary hover:text-foreground transition-colors"
              onClick={closeMobileMenu}
            >
              <Home size={actionIconSize} className="shrink-0" />
              {!collapsed && <span>Voltar ao site</span>}
            </Link>
            <button
              onClick={() => {
                closeMobileMenu();
                signOut();
              }}
              className="w-full flex items-center gap-3 px-3 py-3 md:py-2.5 rounded-lg text-[15px] md:text-sm text-muted-foreground hover:bg-destructive/10 hover:text-destructive transition-colors"
            >
              <LogOut size={actionIconSize} className="shrink-0" />
              {!collapsed && <span>Sair</span>}
            </button>
          </div>
        )}
      </div>
    </div>
  );

  return (
    <>
      <button onClick={() => setMobileOpen(true)} className="md:hidden fixed top-4 left-4 z-50 p-2.5 rounded-lg bg-card border border-border shadow-sm">
        <Menu size={22} />
      </button>
      {mobileOpen && <div className="md:hidden fixed inset-0 z-40 bg-black/50" onClick={closeMobileMenu} />}
      <aside className={cn(
        "fixed top-0 left-0 h-full bg-card border-r border-border z-50 transition-all duration-300",
        collapsed ? "w-[68px]" : "w-64",
        mobileOpen ? "translate-x-0" : "-translate-x-full md:translate-x-0"
      )}>
        <SidebarContent />
      </aside>
      <div className={cn("hidden md:block shrink-0 transition-all duration-300", collapsed ? "w-[68px]" : "w-64")} />
    </>
  );
};

export default AdminSidebar;
