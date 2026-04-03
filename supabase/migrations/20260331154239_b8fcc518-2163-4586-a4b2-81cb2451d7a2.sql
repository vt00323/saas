CREATE OR REPLACE FUNCTION public.search_barbershops_public(_search text)
RETURNS jsonb
LANGUAGE plpgsql
STABLE SECURITY DEFINER
SET search_path = 'public'
AS $$
BEGIN
  RETURN coalesce((
    SELECT jsonb_agg(jsonb_build_object(
      'id', id,
      'name', name,
      'slug', slug
    ))
    FROM public.barbershops
    WHERE is_active = true
      AND deleted_at IS NULL
      AND name ILIKE '%' || _search || '%'
    LIMIT 10
  ), '[]'::jsonb);
END;
$$;