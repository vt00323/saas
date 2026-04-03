import { useAuth } from "@/contexts/AuthContext";
import type { AppRole } from "@/contexts/AuthContext";

export const useIsAdmin = () => {
  const { isAdmin, loading } = useAuth();
  return { isAdmin, loading };
};

export const useIsStaff = () => {
  const { isStaff, loading } = useAuth();
  return { isStaff, loading };
};

export const useHasRole = (role: AppRole) => {
  const { roles, loading } = useAuth();
  return { hasRole: roles.includes(role), loading };
};

/** Routes that staff CANNOT access */
export const STAFF_BLOCKED_ROUTES = [
  "/admin/financeiro",
  "/admin/contas/pagar",
  "/admin/contas/receber",
  "/admin/relatorios/geral",
  "/admin/relatorios/financeiro",
  "/admin/site",
  "/admin/barbeiros",
  "/admin/logs",
  "/admin/notificacoes",
  "/admin/produtos",
];

/** Sidebar labels that staff CANNOT see */
export const STAFF_BLOCKED_LABELS = [
  "Financeiro",
  "Contas",
  "Relatórios",
  "Config. Barbearia",
  "Profissionais",
  "Logs de Atividades",
  "Notificações",
  "Produtos",
];
