import { useState, useEffect, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useTenant } from "@/contexts/TenantContext";

export const useCategoryAccess = () => {
  const { barbershopId } = useTenant();
  const [allowedCategories, setAllowedCategories] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!barbershopId) {
      setAllowedCategories([]);
      setLoading(false);
      return;
    }

    const fetchCategories = async () => {
      setLoading(true);

      // Get barbershop plan_id
      const { data: shop } = await supabase
        .from("barbershops")
        .select("plan_id")
        .eq("id", barbershopId)
        .single();

      if (!shop?.plan_id) {
        setAllowedCategories([]);
        setLoading(false);
        return;
      }

      // Get linked categories
      const { data: links } = await supabase
        .from("plan_categories")
        .select("category_id, categories(nome)")
        .eq("plan_id", shop.plan_id);

      if (links) {
        const names = links
          .map((l: any) => (l.categories as any)?.nome?.toLowerCase())
          .filter(Boolean);
        setAllowedCategories(names);
      } else {
        setAllowedCategories([]);
      }

      setLoading(false);
    };

    fetchCategories();
  }, [barbershopId]);

  const hasAccess = useCallback(
    (category: string): boolean => {
      if (loading) return true; // Allow during loading to prevent flash
      return allowedCategories.includes(category.toLowerCase());
    },
    [allowedCategories, loading]
  );

  return { allowedCategories, loading, hasAccess };
};
