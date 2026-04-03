-- Fix: Prevent tenant admins from deleting owner/admin role entries
-- Drop the existing policy and replace with scoped ones

DROP POLICY IF EXISTS "Admins can manage staff and client roles" ON public.user_roles;

-- INSERT/UPDATE: admins can only assign staff and user roles (no change)
CREATE POLICY "Admins can insert staff and client roles"
ON public.user_roles
FOR INSERT
TO authenticated
WITH CHECK (
  public.has_role(auth.uid(), 'admin'::app_role)
  AND role IN ('staff'::app_role, 'user'::app_role)
);

CREATE POLICY "Admins can update staff and client roles"
ON public.user_roles
FOR UPDATE
TO authenticated
USING (
  public.has_role(auth.uid(), 'admin'::app_role)
  AND role IN ('staff'::app_role, 'user'::app_role)
)
WITH CHECK (
  public.has_role(auth.uid(), 'admin'::app_role)
  AND role IN ('staff'::app_role, 'user'::app_role)
);

-- DELETE: admins can only delete staff and user roles, NOT owner or admin
CREATE POLICY "Admins can delete staff and client roles only"
ON public.user_roles
FOR DELETE
TO authenticated
USING (
  public.has_role(auth.uid(), 'admin'::app_role)
  AND role IN ('staff'::app_role, 'user'::app_role)
);