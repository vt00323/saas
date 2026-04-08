import { useState, useEffect } from "react";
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

const menuItems: MenuItem[] = [
  { icon: Home, label: "Dashboard", path: "/admin" },
  { icon: CreditCard, label: "Comandas", path: "/admin/comandas" },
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
  { icon: Users, label: "Clientes", path: "/admin/clientes" },
  { icon: Cake, label: "Aniversariantes", path: "/admin/aniversariantes" },
  { icon: Scissors, label: "Serviços", path: "/admin/servicos" },
  { icon: CreditCard, label: "Produtos", path: "/admin/produtos" },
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
  const { barbershopId } = useTenant();
  const { isRouteAllowed } = useTenantPlan();

  // Lock body scroll when mobile sidebar is open
  useEffect(() => {
    if (mobileOpen) {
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
  }, [mobileOpen]);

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
    setOpenMenus(prev => prev.includes(label) ? prev.filter(l => l !== label) : [...prev, label]);
  };

  const isBlocked = (path: string) => !!ROUTE_FEATURE_MAP[path] && !isRouteAllowed(path);

  const handleNavClick = (path: string, e: React.MouseEvent) => {
    if (isBlocked(path)) {
      e.preventDefault();
      navigate("/admin/plano-bloqueado");
      setMobileOpen(false);
    } else {
      setMobileOpen(false);
    }
  };

  const renderMenuItem = (item: MenuItem) => {
    if (item.children) {
      const isOpen = openMenus.includes(item.label);
      const hasActiveChild = item.children.some(c => isActive(c.path));
      const allChildrenBlocked = item.children.every(c => isBlocked(c.path));
      return (
        <div key={item.label}>
          <button
            onClick={() => allChildrenBlocked ? navigate("/admin/plano-bloqueado") : toggleSubmenu(item.label)}
            className={cn(
              "w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors",
              allChildrenBlocked ? "text-muted-foreground/50 cursor-not-allowed" :
              hasActiveChild ? "text-primary" : "text-muted-foreground hover:bg-secondary hover:text-foreground"
            )}
          >
            <item.icon size={20} />
            {!collapsed && (
              <>
                <span className="flex-1 text-left">{item.label}</span>
                {allChildrenBlocked ? <Lock size={14} className="text-muted-foreground/40" /> : <ChevronDown size={14} className={cn("transition-transform", isOpen && "rotate-180")} />}
              </>
            )}
          </button>
          {!collapsed && isOpen && !allChildrenBlocked && (
            <div className="ml-8 space-y-0.5 mt-0.5">
              {item.children.map(child => {
                const blocked = isBlocked(child.path);
                return (
                  <Link
                    key={child.path}
                    to={blocked ? "#" : child.path}
                    onClick={(e) => handleNavClick(child.path, e)}
                    className={cn(
                      "flex items-center justify-between px-3 py-2 rounded-lg text-sm transition-colors",
                      blocked ? "text-muted-foreground/50 cursor-not-allowed" :
                      isActive(child.path) ? "text-primary bg-primary/10" : "text-muted-foreground hover:bg-secondary hover:text-foreground"
                    )}
                  >
                    <span>{child.label}</span>
                    {blocked && <Lock size={12} className="text-muted-foreground/40" />}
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
          "flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors",
          blocked ? "text-muted-foreground/50 cursor-not-allowed" :
          isActive(item.path!) ? "bg-primary/10 text-primary" : "text-muted-foreground hover:bg-secondary hover:text-foreground"
        )}
      >
        <item.icon size={20} />
        {!collapsed && (
          <>
            <span className="flex-1">{item.label}</span>
            {item.path === "/admin/agendamentos" && pendingCount > 0 && (
              <span className="bg-destructive text-destructive-foreground text-[10px] font-bold px-1.5 py-0.5 rounded-full min-w-[20px] text-center">
                {pendingCount}
              </span>
            )}
            {blocked && <Lock size={14} className="text-muted-foreground/40" />}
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
        <button onClick={() => setMobileOpen(false)} className="md:hidden p-1.5 rounded-lg hover:bg-secondary text-muted-foreground">
          <X size={18} />
        </button>
      </div>

      <nav className="flex-1 p-3 space-y-0.5 overflow-y-auto sidebar-scroll">
        {menuItems
          .filter((item) => !isStaff || !STAFF_BLOCKED_LABELS.includes(item.label))
          .map(renderMenuItem)}
      </nav>

      <div className="border-t border-border">
        {!collapsed && (
          <button
            onClick={() => setBottomCollapsed(!bottomCollapsed)}
            className="w-full flex items-center justify-between px-6 py-2.5 text-xs font-semibold text-muted-foreground/70 hover:text-muted-foreground transition-colors uppercase tracking-wider"
          >
            <span>Mais opções</span>
            <ChevronDown size={14} className={cn("transition-transform", bottomCollapsed && "-rotate-180")} />
          </button>
        )}
        {(!bottomCollapsed || collapsed) && (
          <div className="p-3 pt-0 space-y-0.5">
            <button
              onClick={toggleTheme}
              className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium text-muted-foreground hover:bg-secondary hover:text-foreground transition-colors"
            >
              {theme === "dark" ? <Sun size={20} /> : <Moon size={20} />}
              {!collapsed && <span>{theme === "dark" ? "Modo Claro" : "Modo Escuro"}</span>}
            </button>
            {bottomItems.map(renderMenuItem)}
            <a
              href="https://wa.me/5500000000000"
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium text-green-400 bg-green-500/10 hover:bg-green-500/20 transition-colors"
            >
              <MessageCircle size={20} />
              {!collapsed && <span>Fale Conosco</span>}
            </a>
            <Link
              to="/"
              className="flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm text-muted-foreground hover:bg-secondary hover:text-foreground transition-colors"
              onClick={() => setMobileOpen(false)}
            >
              <Home size={20} />
              {!collapsed && <span>Voltar ao site</span>}
            </Link>
            <button
              onClick={signOut}
              className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm text-muted-foreground hover:bg-destructive/10 hover:text-destructive transition-colors"
            >
              <LogOut size={20} />
              {!collapsed && <span>Sair</span>}
            </button>
          </div>
        )}
      </div>
    </div>
  );

  return (
    <>
      <button onClick={() => setMobileOpen(true)} className="md:hidden fixed top-4 left-4 z-50 p-2 rounded-lg bg-card border border-border">
        <Menu size={20} />
      </button>
      {mobileOpen && <div className="md:hidden fixed inset-0 z-40 bg-black/50" onClick={() => setMobileOpen(false)} />}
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
