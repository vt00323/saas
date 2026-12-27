import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { MemoryRouter } from "react-router-dom";
import AdminSidebar from "@/components/admin/AdminSidebar";
vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ isStaff: false, signOut: vi.fn() }) }));
vi.mock("@/contexts/ThemeContext", () => ({ useTheme: () => ({ theme: "dark", toggleTheme: vi.fn() }) }));
vi.mock("@/contexts/TenantContext", () => ({ useTenant: () => ({ barbershopId: null }) }));
vi.mock("@/hooks/useTenantPlan", () => ({ ROUTE_FEATURE_MAP: {}, useTenantPlan: () => ({ isRouteAllowed: () => true }) }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));
afterEach(cleanup);
describe("Submenus administrativos", () => {
  it.each([ ["Contas", "Contas a Pagar"], ["Relatórios", "Relatório Geral"] ])("abre %s mesmo com o menu recolhido", (menu, child) => {
    render(<MemoryRouter><AdminSidebar /></MemoryRouter>);
    fireEvent.click(screen.getByRole("button", { name: "Recolher menu", exact: true }));
    expect(screen.getByRole("button", { name: "Expandir menu", exact: true })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: menu, exact: true }));
    expect(screen.getByRole("link", { name: child, exact: true })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: menu, exact: true })).toHaveAttribute("aria-expanded", "true");
  });
});
