-- Create RPC for public barbershop lookup (hides billing/plan fields)
CREATE OR REPLACE FUNCTION public.get_public_barbershop(_slug text)
RETURNS jsonb
LANGUAGE plpgsql
STABLE SECURITY DEFINER
SET search_path = 'public'
AS $$
DECLARE
  _result jsonb;
BEGIN
  SELECT jsonb_build_object(
    'id', id,
    'name', name,
    'slug', slug,
    'logo_url', logo_url,
    'status', status,
    'is_active', is_active,
    'booking_blocked', booking_blocked,
    'blocking_message', blocking_message,
    'advance_payment_enabled', advance_payment_enabled,
    'advance_payment_type', advance_payment_type,
    'advance_payment_value', advance_payment_value,
    'allow_client_cancellation', allow_client_cancellation,
    'cancellation_min_hours', cancellation_min_hours
  ) INTO _result
  FROM public.barbershops
  WHERE slug = _slug AND is_active = true AND deleted_at IS NULL;

  RETURN _result;
END;
$$;

-- Create RPC for public blocked times (hides reason)
CREATE OR REPLACE FUNCTION public.get_public_blocked_times(_barber_id uuid, _barbershop_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
STABLE SECURITY DEFINER
SET search_path = 'public'
AS $$
BEGIN
  RETURN coalesce((
    SELECT jsonb_agg(jsonb_build_object(
      'id', id,
      'blocked_date', blocked_date,
      'end_date', end_date,
      'start_time', start_time,
      'end_time', end_time,
      'all_day', all_day,
      'name', name
    ))
    FROM public.blocked_times
    WHERE barber_id = _barber_id AND barbershop_id = _barbershop_id
  ), '[]'::jsonb);
END;
$$;

-- Remove anonymous direct SELECT on barbershops (authenticated users keep access via other policies)
DROP POLICY IF EXISTS "Anyone can view active barbershops" ON public.barbershops;

-- Re-create for authenticated users only
CREATE POLICY "Authenticated users can view active barbershops"
ON public.barbershops FOR SELECT
TO authenticated
USING (is_active = true AND deleted_at IS NULL);

-- Remove anon direct SELECT on blocked_times  
DROP POLICY IF EXISTS "Anyone can view blocked times" ON public.blocked_times;

-- Re-create for authenticated users only
CREATE POLICY "Authenticated users can view blocked times"
ON public.blocked_times FOR SELECT
TO authenticated
USING (true);

-- Remove anonymous direct SELECT on barbers (keep only for authenticated)
DROP POLICY IF EXISTS "Anon can view barbers basic info" ON public.barbers;

-- Create RPC for public barber info (hides phone)
CREATE OR REPLACE FUNCTION public.get_public_barbers(_barbershop_id uuid)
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
      'bio', bio,
      'photo_url', photo_url,
      'is_available', is_available,
      'unavailable_message', unavailable_message,
      'unavailable_until', unavailable_until,
      'ask_birth_date', ask_birth_date
    ) ORDER BY name)
    FROM public.barbers
    WHERE barbershop_id = _barbershop_id AND is_active = true
  ), '[]'::jsonb);
END;
$$;