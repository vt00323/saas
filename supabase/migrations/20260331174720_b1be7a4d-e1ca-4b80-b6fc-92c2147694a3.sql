
CREATE OR REPLACE FUNCTION public.get_public_plans()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _result jsonb;
BEGIN
  SELECT jsonb_agg(
    jsonb_build_object(
      'name', p.name,
      'price', p.price,
      'recommended', p.recommended,
      'limits', p.limits
    ) ORDER BY p.price ASC
  )
  INTO _result
  FROM plans p
  WHERE p.is_active = true;

  RETURN COALESCE(_result, '[]'::jsonb);
END;
$$;
