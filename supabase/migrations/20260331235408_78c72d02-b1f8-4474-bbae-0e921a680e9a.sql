
-- Add has_trial column to plans table
ALTER TABLE public.plans ADD COLUMN IF NOT EXISTS has_trial boolean NOT NULL DEFAULT false;

-- Update get_public_plans to include has_trial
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
      'limits', p.limits,
      'has_trial', p.has_trial
    ) ORDER BY p.price ASC
  )
  INTO _result
  FROM plans p
  WHERE p.is_active = true;

  RETURN COALESCE(_result, '[]'::jsonb);
END;
$$;
