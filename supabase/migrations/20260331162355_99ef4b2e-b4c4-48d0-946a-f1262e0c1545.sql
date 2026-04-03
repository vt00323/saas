
-- 1. Remove anon access to barbers (public scheduling uses RPCs)
DROP POLICY IF EXISTS "Public can view active barbers" ON public.barbers;

-- 2. Restrict staff from PII tables — use get_admin_only_barbershop_ids instead of get_admin_barbershop_ids
-- comandas
DROP POLICY IF EXISTS "Admins can view comandas" ON public.comandas;
DROP POLICY IF EXISTS "Members can view comandas" ON public.comandas;
CREATE POLICY "Admins can view comandas"
ON public.comandas FOR SELECT TO authenticated
USING (barbershop_id IN (SELECT public.get_admin_only_barbershop_ids(auth.uid())));

DROP POLICY IF EXISTS "Admins can insert comandas" ON public.comandas;
DROP POLICY IF EXISTS "Members can insert comandas" ON public.comandas;
CREATE POLICY "Admins can insert comandas"
ON public.comandas FOR INSERT TO authenticated
WITH CHECK (barbershop_id IN (SELECT public.get_admin_only_barbershop_ids(auth.uid())));

DROP POLICY IF EXISTS "Admins can update comandas" ON public.comandas;
DROP POLICY IF EXISTS "Members can update comandas" ON public.comandas;
CREATE POLICY "Admins can update comandas"
ON public.comandas FOR UPDATE TO authenticated
USING (barbershop_id IN (SELECT public.get_admin_only_barbershop_ids(auth.uid())));

-- recurring_appointments
DROP POLICY IF EXISTS "Admins can view recurring" ON public.recurring_appointments;
DROP POLICY IF EXISTS "Members can view recurring" ON public.recurring_appointments;
CREATE POLICY "Admins can view recurring"
ON public.recurring_appointments FOR SELECT TO authenticated
USING (barbershop_id IN (SELECT public.get_admin_only_barbershop_ids(auth.uid())));

DROP POLICY IF EXISTS "Admins can manage recurring" ON public.recurring_appointments;
DROP POLICY IF EXISTS "Members can manage recurring" ON public.recurring_appointments;
CREATE POLICY "Admins can manage recurring"
ON public.recurring_appointments FOR ALL TO authenticated
USING (barbershop_id IN (SELECT public.get_admin_only_barbershop_ids(auth.uid())));

-- activity_logs
DROP POLICY IF EXISTS "Admins can view activity_logs" ON public.activity_logs;
DROP POLICY IF EXISTS "Members can view activity_logs" ON public.activity_logs;
CREATE POLICY "Admins can view activity_logs"
ON public.activity_logs FOR SELECT TO authenticated
USING (barbershop_id IN (SELECT public.get_admin_only_barbershop_ids(auth.uid())));

-- 3. Fix user_roles UPDATE WITH CHECK to include barbershop membership validation
DROP POLICY IF EXISTS "Admins can update user roles" ON public.user_roles;
CREATE POLICY "Admins can update user roles"
ON public.user_roles FOR UPDATE TO authenticated
USING (
  role IN ('staff', 'user')
  AND user_id IN (
    SELECT ub.user_id FROM public.user_barbershops ub
    WHERE ub.barbershop_id IN (SELECT public.get_admin_barbershop_ids(auth.uid()))
  )
)
WITH CHECK (
  role IN ('staff', 'user')
  AND user_id IN (
    SELECT ub.user_id FROM public.user_barbershops ub
    WHERE ub.barbershop_id IN (SELECT public.get_admin_barbershop_ids(auth.uid()))
  )
);
