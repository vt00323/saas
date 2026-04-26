import { useState, useEffect, useMemo } from "react";
import { supabase } from "@/integrations/supabase/client";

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
}

/**
 * Custom hook to centralize tenant branding logic and data fetching.
 * Implements fallback logic and persistence in a standardized way.
 */
export const useTenantBranding = (slug: string | undefined) => {
  const [branding, setBranding] = useState<TenantBranding>({
    name: localStorage.getItem("tenant_name") || "Barbearia",
    description: "",
    about: "",
    address: "",
    phone: "",
    whatsapp: "",
    instagram: "",
    logoUrl: null,
    loading: true,
  });

  useEffect(() => {
    if (!slug) return;

    const fetchBranding = async () => {
      // Find barbershop by slug using RPC
      const { data: shopRaw } = await supabase.rpc("get_public_barbershop" as any, { _slug: slug });
      const shop = shopRaw as any;

      if (!shop) {
        setBranding(prev => ({ ...prev, loading: false }));
        return;
      }

      // Parallel fetch settings and other metadata
      const { data: settingsRows } = await supabase
        .from("barbershop_settings")
        .select("*")
        .eq("barbershop_id", shop.id)
        .order("updated_at", { ascending: false })
        .limit(10);

      const rows = (settingsRows as any[] | null) ?? [];
      
      const pickLatestText = (field: string) => {
        const val = rows
          .map((row) => row?.[field])
          .find((value) => typeof value === "string" && value.trim().length > 0);
        return val ? val.trim() : "";
      };


      const resolvedName = pickLatestText("name") || shop.name?.trim() || "Barbearia";
      const resolvedDescription = pickLatestText("description") 
        || shop.description?.trim() 
        || pickLatestText("about") 
        || shop.about?.trim() 
        || "";
      const resolvedAbout = pickLatestText("about") || shop.about?.trim() || resolvedDescription;

      // Persist in localStorage for cross-page consistency
      localStorage.setItem("tenant_name", resolvedName);
      localStorage.setItem("tenant_slug", slug);

      setBranding({
        name: resolvedName,
        description: resolvedDescription,
        about: resolvedAbout,
        address: pickLatestText("address"),
        phone: pickLatestText("phone"),
        whatsapp: pickLatestText("whatsapp"),
        instagram: pickLatestText("instagram"),
        logoUrl: shop.logo_url || null,
        loading: false,
      });
    };

    fetchBranding();
  }, [slug]);

  return useMemo(() => branding, [branding]);
};
