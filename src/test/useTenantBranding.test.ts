import { describe, it, expect, vi, beforeEach } from "vitest";
import { renderHook, waitFor, act } from "@testing-library/react";
import { useTenantBranding } from "@/hooks/useTenantBranding";
import { supabase } from "@/integrations/supabase/client";
import { safeStorage } from "@/lib/sanitize";

// Mock Supabase
vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    rpc: vi.fn(() => Promise.resolve({ data: null, error: null })),
    from: vi.fn(() => ({
      select: vi.fn(() => ({
        eq: vi.fn(() => ({
          order: vi.fn(() => ({
            limit: vi.fn(() => Promise.resolve({ data: [], error: null })),
          })),
        })),
      })),
    })),
  },
}));

describe("useTenantBranding", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    // Default mock for rpc
    (supabase.rpc as any).mockResolvedValue({ data: null, error: null });
  });

  it("returns initial state with loading", async () => {
    const { result } = renderHook(() => useTenantBranding("test-slug"));
    expect(result.current.loading).toBe(true);
    expect(result.current.name).toBe("Barbearia");
  });

  it("loads from cache if available", async () => {
    const cachedData = {
      name: "Cached Shop",
      description: "Cached Desc",
      loading: false,
    };
    safeStorage.setItem("tenant_branding_test-slug", JSON.stringify(cachedData));

    const { result } = renderHook(() => useTenantBranding("test-slug"));
    expect(result.current.name).toBe("Cached Shop");
    expect(result.current.loading).toBe(true); 
  });

  it("fetches data from API and updates state", async () => {
    const mockShop = { id: "123", name: "API Shop", logo_url: "logo.png" };
    (supabase.rpc as any).mockResolvedValueOnce({ data: mockShop, error: null });

    const { result } = renderHook(() => useTenantBranding("test-slug"));

    await waitFor(() => expect(result.current.loading).toBe(false), { timeout: 3000 });
    expect(result.current.name).toBe("API Shop");
    expect(result.current.logoUrl).toBe("logo.png");
  });

  it("handles API errors gracefully", async () => {
    (supabase.rpc as any).mockResolvedValueOnce({ data: null, error: { message: "Network error" } });

    const { result } = renderHook(() => useTenantBranding("test-slug"));

    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.error).toBe("Network error");
  });

  it("sanitizes API data", async () => {
    const mockShop = { id: "123", name: "<b>Shop</b> <script>alert(1)</script>", logo_url: "logo.png" };
    (supabase.rpc as any).mockResolvedValueOnce({ data: mockShop, error: null });

    const { result } = renderHook(() => useTenantBranding("test-slug"));

    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.name).toBe("Shop");
  });
});
