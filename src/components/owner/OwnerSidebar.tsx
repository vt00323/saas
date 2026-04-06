import { useState } from "react";
import { NavLink, useLocation } from "react-router-dom";
import {
  LayoutDashboard, Building2, CreditCard, Receipt, TrendingUp,
  Package, BarChart3, FileText, Settings, LogOut, Shield, Menu, X, Users, Activity, Bell,
  PanelLeftClose, PanelLeftOpen, Tag, ClipboardCheck, Ticket, AlertTriangle
} from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { cn } from "@/lib/utils";

type NavSection = {
  label: string;
  items: { to: string; label: string; icon: React.ElementType; end?: boolean; soon?: boolean }[];
};

const sections: NavSection[] = [
  {
    label: "CONTROL",
    items: [
      { to: "/owner", label: "Dashboard", icon: LayoutDashboard, end: true },
      { to: "/owner/aprovacoes", label: "Aprovações", icon: ClipboardCheck },
    ],
  },
  {
    label: "CLIENTES",
    items: [
      { to: "/owner/tenants", label: "Tenants", icon: Building2 },
      { to: "/owner/usuarios", label: "Usuários", icon: Users },
      { to: "/owner/clientes", label: "Clientes", icon: Users },
      { to: "/owner/avisos", label: "Avisos", icon: Bell },
    ],
  },
  {
    label: "FINANCEIRO",
    items: [
      { to: "/owner/relatorios", label: "Relatórios", icon: BarChart3 },
      { to: "/owner/cobranca", label: "Cobrança", icon: Receipt },
      { to: "/owner/pendencias", label: "Pendências", icon: AlertTriangle },
      { to: "/owner/pagamentos", label: "Pagamentos", icon: CreditCard },
      { to: "/owner/receita", label: "Receita / MRR", icon: TrendingUp },
    ],
  },
  {
    label: "PRODUTO",
    items: [
      { to: "/owner/planos", label: "Planos", icon: Package },
      { to: "/owner/categorias", label: "Categorias", icon: Tag },
      { to: "/owner/cupons", label: "Cupons", icon: Ticket },
    ],
  },
  {
    label: "SISTEMA",
    items: [
      { to: "/owner/metricas", label: "Métricas", icon: BarChart3 },
      { to: "/owner/monitoramento", label: "Monitoramento", icon: Activity },
      { to: "/owner/configuracoes", label: "Configurações", icon: Settings },
    ],
  },
];

interface OwnerSidebarProps {
  collapsed: boolean;
  onToggle: () => void;
}

const OwnerSidebar = ({ collapsed, onToggle }: OwnerSidebarProps) => {
  const { signOut } = useAuth();
  const location = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);

  const isActive = (to: string, end?: boolean) =>
    end ? location.pathname === to : location.pathname.startsWith(to);

  const navContent = (
    <div className="flex flex-col h-full">
      <nav className="flex-1 p-3 space-y-5 overflow-y-auto">
        {sections.map((section) => (
          <div key={section.label}>
            {!collapsed && (
              <p className="px-3 mb-1.5 text-[10px] font-bold tracking-widest text-muted-foreground/60 uppercase">
                {section.label}
              </p>
            )}
            <div className="space-y-0.5">
              {section.items.map((link) => (
                <NavLink
                  key={link.to}
                  to={link.soon ? "#" : link.to}
                  end={link.end}
                  title={collapsed ? link.label : undefined}
                  onClick={(e) => {
                    if (link.soon) { e.preventDefault(); return; }
                    setMobileOpen(false);
                  }}
                  className={cn(
                    "flex items-center gap-3 rounded-lg text-sm transition-colors",
                    collapsed ? "px-2 py-2 justify-center" : "px-3 py-2",
                    link.soon
                      ? "text-muted-foreground/40 cursor-not-allowed"
                      : isActive(link.to, link.end)
                        ? "bg-primary/10 text-primary font-medium"
                        : "text-muted-foreground hover:bg-muted hover:text-foreground"
                  )}
                >
                  <link.icon className="h-4 w-4 shrink-0" />
                  {!collapsed && <span className="flex-1">{link.label}</span>}
                  {!collapsed && link.soon && (
                    <span className="text-[9px] font-semibold bg-muted px-1.5 py-0.5 rounded text-muted-foreground/50">
                      EM BREVE
                    </span>
                  )}
                </NavLink>
              ))}
            </div>
          </div>
        ))}
      </nav>
      <div className="p-3 border-t border-border">
        <button
          onClick={() => signOut()}
          title={collapsed ? "Sair" : undefined}
          className={cn(
            "flex items-center gap-3 rounded-lg text-sm text-muted-foreground hover:bg-muted hover:text-foreground w-full transition-colors",
            collapsed ? "px-2 py-2 justify-center" : "px-3 py-2"
          )}
        >
          <LogOut className="h-4 w-4" />
          {!collapsed && "Sair"}
        </button>
      </div>
    </div>
  );

  return (
    <>
      {/* Mobile top bar */}
      <div className="md:hidden fixed top-0 left-0 right-0 z-50 bg-card border-b border-border px-4 py-3 flex items-center gap-3">
        <button onClick={() => setMobileOpen(!mobileOpen)} className="p-1">
          {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
        <div className="flex items-center gap-2">
          <Shield className="h-4 w-4 text-primary" />
          <span className="font-bold text-sm text-foreground">Owner Panel</span>
        </div>
      </div>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div className="md:hidden fixed inset-0 z-40" onClick={() => setMobileOpen(false)}>
          <div className="absolute inset-0 bg-black/50" />
          <aside
            className="absolute top-[53px] left-0 bottom-0 w-64 bg-card border-r border-border flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            {/* In mobile drawer, always show expanded */}
            <OwnerSidebarExpanded signOut={signOut} location={location} isActive={isActive} setMobileOpen={setMobileOpen} />
          </aside>
        </div>
      )}

      {/* Desktop sidebar */}
      <aside className={cn(
        "hidden md:flex flex-col h-screen sticky top-0 bg-card border-r border-border shrink-0 transition-all duration-200",
        collapsed ? "w-14" : "w-60"
      )}>
        <div className={cn(
          "relative border-b border-border flex items-center",
          collapsed ? "p-2 justify-center" : "p-4 pr-12"
        )}>
          {!collapsed && (
            <div className="flex items-center gap-2 min-w-0">
              <Shield className="h-5 w-5 text-primary shrink-0" />
              <span className="font-bold text-foreground truncate">Owner Panel</span>
            </div>
          )}
          <button
            onClick={onToggle}
            className={cn(
              "p-1.5 rounded-md border border-border/70 bg-background text-muted-foreground hover:bg-muted hover:text-foreground transition-colors",
              !collapsed && "absolute top-1/2 -translate-y-1/2 right-3"
            )}
            title={collapsed ? "Expandir menu" : "Recolher menu"}
            aria-label={collapsed ? "Expandir menu" : "Recolher menu"}
          >
            {collapsed ? <PanelLeftOpen className="h-4 w-4" /> : <PanelLeftClose className="h-4 w-4" />}
          </button>
        </div>
        {navContent}
      </aside>
    </>
  );
};

/* Mobile-only expanded nav (no collapse logic) */
function OwnerSidebarExpanded({ signOut, location, isActive, setMobileOpen }: {
  signOut: () => void;
  location: ReturnType<typeof useLocation>;
  isActive: (to: string, end?: boolean) => boolean;
  setMobileOpen: (v: boolean) => void;
}) {
  return (
    <div className="flex flex-col h-full">
      <nav className="flex-1 p-3 space-y-5 overflow-y-auto">
        {sections.map((section) => (
          <div key={section.label}>
            <p className="px-3 mb-1.5 text-[10px] font-bold tracking-widest text-muted-foreground/60 uppercase">
              {section.label}
            </p>
            <div className="space-y-0.5">
              {section.items.map((link) => (
                <NavLink
                  key={link.to}
                  to={link.soon ? "#" : link.to}
                  end={link.end}
                  onClick={(e) => {
                    if (link.soon) { e.preventDefault(); return; }
                    setMobileOpen(false);
                  }}
                  className={cn(
                    "flex items-center gap-3 px-3 py-2 rounded-lg text-sm transition-colors",
                    link.soon
                      ? "text-muted-foreground/40 cursor-not-allowed"
                      : isActive(link.to, link.end)
                        ? "bg-primary/10 text-primary font-medium"
                        : "text-muted-foreground hover:bg-muted hover:text-foreground"
                  )}
                >
                  <link.icon className="h-4 w-4 shrink-0" />
                  <span className="flex-1">{link.label}</span>
                  {link.soon && (
                    <span className="text-[9px] font-semibold bg-muted px-1.5 py-0.5 rounded text-muted-foreground/50">
                      EM BREVE
                    </span>
                  )}
                </NavLink>
              ))}
            </div>
          </div>
        ))}
      </nav>
      <div className="p-3 border-t border-border">
        <button
          onClick={() => signOut()}
          className="flex items-center gap-3 px-3 py-2 rounded-lg text-sm text-muted-foreground hover:bg-muted hover:text-foreground w-full transition-colors"
        >
          <LogOut className="h-4 w-4" />
          Sair
        </button>
      </div>
    </div>
  );
}

export default OwnerSidebar;
