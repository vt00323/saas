import { useMemo } from "react";
import { useParams } from "react-router-dom";
import { safeStorage } from "@/lib/sanitize";

/**
 * Hook to manage the tenant slug as a single source of truth.
 * Prioritizes the route param, then syncs with localStorage.
 */
export const useTenantSlug = () => {
  const { slug: routeSlug } = useParams<{ slug: string }>();

  // Sync to localStorage whenever routeSlug changes
  if (routeSlug) {
    safeStorage.setItem("tenant_slug", routeSlug);
  }

  const effectiveSlug = useMemo(() => {
    return routeSlug || safeStorage.getItem("tenant_slug") || undefined;
  }, [routeSlug]);

  return effectiveSlug;
};
