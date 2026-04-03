-- Fix 1: Restrict barber SELECT for non-admin users
-- Drop existing authenticated policy
DROP POLICY IF EXISTS "Clients can view active barbers" ON public.barbers;

-- Create scoped policy: admins of the barbershop see all, others see only non-sensitive
-- Since RLS is row-level, we use a view approach for clients
CREATE POLICY "Members can view active barbers"
ON public.barbers FOR SELECT
TO authenticated
USING (
  is_active = true
  AND (
    -- Admins of this barbershop see everything
    barbershop_id IN (SELECT public.get_admin_barbershop_ids(auth.uid()))
    -- Members see barbers of their barbershops
    OR barbershop_id IN (SELECT public.get_user_barbershop_ids(auth.uid()))
  )
);

-- Fix 2: Scope user_roles INSERT/UPDATE to same barbershop
DROP POLICY IF EXISTS "Admins can insert staff and client roles" ON public.user_roles;
DROP POLICY IF EXISTS "Admins can update staff and client roles" ON public.user_roles;

CREATE POLICY "Admins can insert staff and client roles"
ON public.user_roles FOR INSERT
TO authenticated
WITH CHECK (
  public.has_role(auth.uid(), 'admin'::app_role)
  AND role IN ('staff'::app_role, 'user'::app_role)
  AND EXISTS (
    SELECT 1 FROM public.user_barbershops ub1
    JOIN public.user_barbershops ub2 ON ub1.barbershop_id = ub2.barbershop_id
    WHERE ub1.user_id = auth.uid() AND ub1.role = 'admin'
      AND ub2.user_id = user_roles.user_id
  )
);

CREATE POLICY "Admins can update staff and client roles"
ON public.user_roles FOR UPDATE
TO authenticated
USING (
  public.has_role(auth.uid(), 'admin'::app_role)
  AND role IN ('staff'::app_role, 'user'::app_role)
  AND EXISTS (
    SELECT 1 FROM public.user_barbershops ub1
    JOIN public.user_barbershops ub2 ON ub1.barbershop_id = ub2.barbershop_id
    WHERE ub1.user_id = auth.uid() AND ub1.role = 'admin'
      AND ub2.user_id = user_roles.user_id
  )
)
WITH CHECK (
  public.has_role(auth.uid(), 'admin'::app_role)
  AND role IN ('staff'::app_role, 'user'::app_role)
);

-- Fix 3: Restrict barbershops to only members (not all authenticated users)
DROP POLICY IF EXISTS "Authenticated users can view active barbershops" ON public.barbershops;

CREATE POLICY "Members can view their barbershops"
ON public.barbershops FOR SELECT
TO authenticated
USING (
  is_active = true AND deleted_at IS NULL
  AND id IN (SELECT public.get_user_barbershop_ids(auth.uid()))
);

-- Owner can see all barbershops
CREATE POLICY "Owner can view all barbershops"
ON public.barbershops FOR SELECT
TO authenticated
USING (
  public.has_role(auth.uid(), 'owner'::app_role)
);