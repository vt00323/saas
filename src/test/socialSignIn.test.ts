import { describe, expect, it, vi, afterEach } from "vitest";
import { fetchSocialProviders, getSafeLoginRedirect, isNewSocialAccount } from "@/lib/socialSignIn";
afterEach(() => vi.unstubAllGlobals());
describe("Acesso social", () => {
  it("não trata uma conta já cadastrada como novo cadastro", () => {
    expect(isNewSocialAccount("2026-12-01T12:00:00Z", Date.parse("2026-12-28T12:00:00Z"))).toBe(false);
  });
  it("exige conclusão do cadastro para uma conta criada no acesso social", () => {
    expect(isNewSocialAccount("2026-12-28T12:01:00Z", Date.parse("2026-12-28T12:00:00Z"))).toBe(true);
  });
  it("não habilita provedores que não estão explicitamente ativos", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: true, json: async () => ({ external: { google: true, apple: false } }) }));
    expect(await fetchSocialProviders()).toEqual({ google: true, apple: false });
  });
  it("não inventa disponibilidade quando a consulta falha", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: false }));
    await expect(fetchSocialProviders()).rejects.toThrow();
  });
  it("mantém o retorno ao painel dentro do próprio sistema", () => {
    expect(getSafeLoginRedirect("/admin")).toBe("/admin");
    expect(getSafeLoginRedirect("https://example.org")).toBeNull();
    expect(getSafeLoginRedirect("//example.org")).toBeNull();
    expect(getSafeLoginRedirect("/\\example.org")).toBeNull();
  });
});
