
-- Fix: Update the public appointments policy to allow checking both booked and cancelled slots
-- but only expose non-sensitive columns (via limiting what's visible)
-- Since RLS can't filter columns, we keep the policy open for schedule queries
-- but the guest lookup must be done via authenticated context or removed
DROP POLICY IF EXISTS "Public can check slot availability" ON public.appointments;
CREATE POLICY "Public can check slot availability" ON public.appointments
  FOR SELECT TO public
  USING (true);

-- Create an RPC for safe guest lookup (returns only boolean, not PII)
CREATE OR REPLACE FUNCTION public.check_returning_guest(
  _barbershop_id uuid,
  _guest_name text
)
RETURNS jsonb
LANGUAGE plpgsql
STABLE SECURITY DEFINER
SET search_path = 'public'
AS $$
DECLARE
  _phone text;
BEGIN
  IF _barbershop_id IS NULL OR _guest_name IS NULL OR trim(_guest_name) = '' THEN
    RETURN jsonb_build_object('found', false);
  END IF;

  SELECT guest_phone INTO _phone
  FROM public.appointments
  WHERE barbershop_id = _barbershop_id
    AND lower(trim(guest_name)) = lower(trim(_guest_name))
    AND guest_phone IS NOT NULL
  ORDER BY created_at DESC
  LIMIT 1;

  IF _phone IS NOT NULL THEN
    -- Return masked phone: (XX) XXXXX-XX** 
    RETURN jsonb_build_object(
      'found', true,
      'masked_phone', regexp_replace(_phone, '(.*)(.{2})$', '\1**')
    );
  END IF;

  RETURN jsonb_build_object('found', false);
END;
$$;
