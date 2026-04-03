
-- Fix: Change barbers_public view to SECURITY INVOKER
DROP VIEW IF EXISTS public.barbers_public;
CREATE VIEW public.barbers_public
WITH (security_invoker = true) AS
SELECT id, barbershop_id, name, photo_url, bio, is_active, is_available, unavailable_until, unavailable_message, ask_birth_date
FROM public.barbers
WHERE is_active = true;

GRANT SELECT ON public.barbers_public TO authenticated, anon;

-- Since the view now uses INVOKER, we need a policy allowing anon/authenticated to read active barbers
-- but only the non-sensitive columns (phone is excluded from the view)
CREATE POLICY "Anyone can view active barbers via view"
ON public.barbers FOR SELECT TO authenticated, anon
USING (is_active = true);
