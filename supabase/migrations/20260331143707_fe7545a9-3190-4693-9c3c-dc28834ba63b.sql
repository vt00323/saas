-- Fix: Admins should only see profiles of users in their barbershops, not ALL profiles
DROP POLICY IF EXISTS "Admins can view all profiles" ON public.profiles;

CREATE POLICY "Admins can view tenant profiles" ON public.profiles
  FOR SELECT TO authenticated
  USING (
    user_id IN (
      SELECT ub.user_id FROM public.user_barbershops ub
      WHERE ub.barbershop_id IN (SELECT public.get_admin_barbershop_ids(auth.uid()))
    )
    OR public.has_role(auth.uid(), 'owner'::app_role)
    OR auth.uid() = user_id
  );

-- Fix: push_subscriptions INSERT should be restricted to barbershop admins/staff
DROP POLICY IF EXISTS "Authenticated can insert push subscriptions" ON public.push_subscriptions;

CREATE POLICY "Admins can insert push subscriptions" ON public.push_subscriptions
  FOR INSERT TO authenticated
  WITH CHECK (
    barbershop_id IN (SELECT public.get_admin_barbershop_ids(auth.uid()))
    OR public.has_role(auth.uid(), 'owner'::app_role)
  );