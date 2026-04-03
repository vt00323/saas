
-- 1. Fix push_subscriptions: restrict SELECT to admin/owner only (remove staff)
DROP POLICY IF EXISTS "Tenant admins can view push_subscriptions" ON public.push_subscriptions;

CREATE POLICY "Tenant admins can view push_subscriptions"
ON public.push_subscriptions
FOR SELECT
TO authenticated
USING (
  barbershop_id IN (SELECT public.get_admin_only_barbershop_ids(auth.uid()))
  OR public.has_role(auth.uid(), 'owner')
);

-- 2. Fix blocked_times: restrict SELECT to admin/staff (not clients)
DROP POLICY IF EXISTS "Members can view blocked times" ON public.blocked_times;

CREATE POLICY "Members can view blocked times"
ON public.blocked_times
FOR SELECT
TO authenticated
USING (
  barbershop_id IN (SELECT public.get_admin_barbershop_ids(auth.uid()))
  OR public.has_role(auth.uid(), 'owner')
);
