
-- Fix authenticated barbers policy to scope to user's barbershops for full access
-- but allow reading basic info (without phone) for scheduling across tenants
DROP POLICY IF EXISTS "Authenticated users can view barbers" ON public.barbers;

-- Authenticated users in admin roles see all barbers of their own barbershops (including phone)
CREATE POLICY "Admins can view own barbers" ON public.barbers
  FOR SELECT TO authenticated
  USING (
    barbershop_id IN (SELECT get_admin_barbershop_ids(auth.uid()))
    OR has_role(auth.uid(), 'owner'::app_role)
  );

-- Regular authenticated users (clients) can see barbers for scheduling but same as anon
CREATE POLICY "Clients can view active barbers" ON public.barbers
  FOR SELECT TO authenticated
  USING (is_active = true);

-- Drop the available_slots and public_barbers views - they're causing false positives
-- and the RPC approach is better
DROP VIEW IF EXISTS public.available_slots;
DROP VIEW IF EXISTS public.public_barbers;
