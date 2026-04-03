-- Fix 1: Remove broad anon SELECT on barbers table, keep only authenticated access
DROP POLICY IF EXISTS "Anyone can view active barbers via view" ON public.barbers;

-- Authenticated users can view active barbers (admins/staff need full data)
CREATE POLICY "Authenticated users can view active barbers"
ON public.barbers FOR SELECT TO authenticated
USING (is_active = true);

-- Anon users should use barbers_public view only (no phone exposed)
GRANT SELECT ON public.barbers_public TO anon;

-- Fix 2: user_roles UPDATE policy - use get_admin_only_barbershop_ids instead of get_admin_barbershop_ids
DROP POLICY IF EXISTS "Admins can update staff and client roles" ON public.user_roles;

CREATE POLICY "Admins can update staff and client roles"
ON public.user_roles FOR UPDATE TO authenticated
USING (
  role IN ('staff', 'user')
  AND user_id IN (
    SELECT ub.user_id FROM public.user_barbershops ub
    WHERE ub.barbershop_id IN (SELECT public.get_admin_only_barbershop_ids(auth.uid()))
  )
  AND user_id != auth.uid()
)
WITH CHECK (
  role IN ('staff', 'user')
  AND user_id IN (
    SELECT ub.user_id FROM public.user_barbershops ub
    WHERE ub.barbershop_id IN (SELECT public.get_admin_only_barbershop_ids(auth.uid()))
  )
  AND user_id != auth.uid()
);