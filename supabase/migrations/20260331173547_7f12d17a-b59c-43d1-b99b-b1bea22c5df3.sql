-- Fix 1: Remove overly permissive barbers SELECT policy
DROP POLICY IF EXISTS "Authenticated users can view active barbers" ON public.barbers;

-- Add a proper scoped policy for clients to see barbers of their own barbershop
CREATE POLICY "Members can view active barbers of their barbershop"
ON public.barbers FOR SELECT TO authenticated
USING (
  is_active = true
  AND barbershop_id IN (SELECT get_user_barbershop_ids(auth.uid()))
);

-- Fix 2: Drop permissive admin_plans policy that allows tenant admins to escalate plans
DROP POLICY IF EXISTS "Tenant admins can manage admin_plans" ON public.admin_plans;

-- Owner-only write access
CREATE POLICY "Owner can manage admin_plans"
ON public.admin_plans FOR ALL TO authenticated
USING (has_role(auth.uid(), 'owner'::app_role))
WITH CHECK (has_role(auth.uid(), 'owner'::app_role));

-- Allow tenant admins to only VIEW their own plan (read-only)
CREATE POLICY "Tenant admins can view own admin_plans"
ON public.admin_plans FOR SELECT TO authenticated
USING (barbershop_id IN (SELECT get_admin_barbershop_ids(auth.uid())));