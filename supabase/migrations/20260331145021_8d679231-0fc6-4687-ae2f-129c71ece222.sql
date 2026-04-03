-- Fix: Admins should only assign staff/client roles, not admin role
DROP POLICY IF EXISTS "Admins can manage non-owner roles" ON public.user_roles;

CREATE POLICY "Admins can manage staff and client roles" ON public.user_roles
  FOR ALL TO authenticated
  USING (has_role(auth.uid(), 'admin'::app_role))
  WITH CHECK (
    has_role(auth.uid(), 'admin'::app_role) 
    AND role IN ('staff'::app_role, 'user'::app_role)
  );