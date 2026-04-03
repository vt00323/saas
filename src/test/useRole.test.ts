import { describe, it, expect } from "vitest";
import { STAFF_BLOCKED_ROUTES, STAFF_BLOCKED_LABELS } from "@/hooks/useRole";

describe("useRole constants", () => {
  it("STAFF_BLOCKED_ROUTES contains financial routes", () => {
    expect(STAFF_BLOCKED_ROUTES).toContain("/admin/financeiro");
    expect(STAFF_BLOCKED_ROUTES).toContain("/admin/contas/pagar");
    expect(STAFF_BLOCKED_ROUTES).toContain("/admin/contas/receber");
  });

  it("STAFF_BLOCKED_ROUTES contains admin-only routes", () => {
    expect(STAFF_BLOCKED_ROUTES).toContain("/admin/site");
    expect(STAFF_BLOCKED_ROUTES).toContain("/admin/barbeiros");
    expect(STAFF_BLOCKED_ROUTES).toContain("/admin/logs");
  });

  it("STAFF_BLOCKED_LABELS blocks sensitive sections", () => {
    expect(STAFF_BLOCKED_LABELS).toContain("Financeiro");
    expect(STAFF_BLOCKED_LABELS).toContain("Relatórios");
    expect(STAFF_BLOCKED_LABELS).toContain("Config. Barbearia");
    expect(STAFF_BLOCKED_LABELS).toContain("Profissionais");
  });

  it("blocked routes are all valid paths", () => {
    for (const route of STAFF_BLOCKED_ROUTES) {
      expect(route).toMatch(/^\/admin\//);
    }
  });
});
