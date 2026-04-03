
-- Fix 1: Remove the overly permissive user_roles UPDATE policy that allows staff to change roles
DROP POLICY IF EXISTS "Admins can update user roles" ON public.user_roles;

-- Fix 2: Remove the broad barbers SELECT policy that exposes phone to clients
DROP POLICY IF EXISTS "Members can view active barbers of their barbershop" ON public.barbers;

-- Re-create barbers policy for admin/staff only (clients should use barbers_public view)
CREATE POLICY "Staff and admins can view barbers of their barbershop"
ON public.barbers FOR SELECT TO authenticated
USING (
  barbershop_id IN (SELECT get_admin_barbershop_ids(auth.uid()))
  OR has_role(auth.uid(), 'owner'::app_role)
);
