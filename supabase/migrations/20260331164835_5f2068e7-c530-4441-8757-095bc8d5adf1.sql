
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
