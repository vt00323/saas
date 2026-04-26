import { useState, useEffect, useMemo, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import { sanitizeText, sanitizeInstagram, safeStorage } from "@/lib/sanitize";

export interface TenantBranding {
  name: string;
  description: string;
  about: string;
  address: string;
  phone: string;
  whatsapp: string;
  instagram: string;
  logoUrl: string | null;
  loading: boolean;
  error?: string | null;
}

const DEFAULT_BRAND: Omit<TenantBranding, "loading"> = {
  name: "Barbearia",
  description: "",
  about: "",
  address: "",
  phone: "",
  whatsapp: "",
  instagram: "",
  logoUrl: null,
};

const STORAGE_KEY_PREFIX = "tenant_branding_";

/**
 * Custom hook to centralize tenant branding logic and data fetching.
 * Implements layered fallback: API -> localStorage -> DEFAULT_BRAND.
 */
export const useTenantBranding = (slug: string | undefined) => {
  // Layered Initial State
  const getInitialState = (): TenantBranding => {
    const cached = slug ? safeStorage.getItem(`${STORAGE_KEY_PREFIX}${slug}`) : null;
    if (cached) {
      try {
        return { ...JSON.parse(cached), loading: true };
      } catch {
        // Fallback if JSON is corrupt
      }
    }
    
    return {
      ...DEFAULT_BRAND,
      name: safeStorage.getItem("tenant_name") || DEFAULT_BRAND.name,
      loading: true,
    };
  };

  const [branding, setBranding] = useState<TenantBranding>(getInitialState);

  const fetchBranding = useCallback(async (currentSlug: string) => {
    try {
      // 1. Find barbershop by slug using RPC
      const { data: shopRaw, error: shopError } = await supabase.rpc("get_public_barbershop" as any, { _slug: currentSlug });
      
      if (shopError) throw shopError;
      const shop = shopRaw as any;

      if (!shop) {
        setBranding(prev => ({ ...prev, loading: false, error: "Shop not found" }));
        return;
      }

      // 2. Fetch settings (parallelizing with RPC would be better, but sticking to existing flow for safety)
      const { data: settingsRows, error: settingsError } = await supabase
        .from("barbershop_settings")
        .select("*")
        .eq("barbershop_id", shop.id)
        .order("updated_at", { ascending: false })
        .limit(10);

      if (settingsError) throw settingsError;

      const rows = (settingsRows as any[] | null) ?? [];
      
      const pickLatestText = (field: string) => {
        const val = rows
          .map((row) => row?.[field])
          .find((value) => typeof value === "string" && value.trim().length > 0);
        return val ? val.trim() : "";
      };

      const rawName = pickLatestText("name") || shop.name || DEFAULT_BRAND.name;
      const rawDescription = pickLatestText("description") 
        || shop.description 
        || pickLatestText("about") 
        || shop.about 
        || "";
      const rawAbout = pickLatestText("about") || shop.about || rawDescription;

      const newBranding: TenantBranding = {
        name: sanitizeText(rawName),
        description: sanitizeText(rawDescription),
        about: sanitizeText(rawAbout),
        address: sanitizeText(pickLatestText("address")),
        phone: sanitizeText(pickLatestText("phone")),
        whatsapp: sanitizeText(pickLatestText("whatsapp")),
        instagram: sanitizeInstagram(pickLatestText("instagram")),
        logoUrl: shop.logo_url || null,
        loading: false,
        error: null,
      };

      // Persistence
      safeStorage.setItem("tenant_name", newBranding.name);
      safeStorage.setItem("tenant_slug", currentSlug);
      safeStorage.setItem(`${STORAGE_KEY_PREFIX}${currentSlug}`, JSON.stringify(newBranding));

      setBranding(newBranding);
    } catch (err: any) {
      console.error("Error fetching tenant branding:", err);
      setBranding(prev => ({ ...prev, loading: false, error: err.message }));
    }
  }, []);

  useEffect(() => {
    if (!slug) return;
    fetchBranding(slug);
  }, [slug, fetchBranding]);

  return useMemo(() => branding, [branding]);
};
