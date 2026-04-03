-- Fix vapid_keys: add RLS policy blocking anon role
CREATE POLICY "No anon access to vapid_keys"
ON public.vapid_keys
FOR ALL
TO anon
USING (false);

-- Fix notification_logs: restrict INSERT to admin/owner only (not staff)
DROP POLICY IF EXISTS "Admins can insert notification logs" ON public.notification_logs;
CREATE POLICY "Admin and owner can insert notification logs"
ON public.notification_logs
FOR INSERT
TO authenticated
WITH CHECK (
  barbershop_id IN (SELECT get_admin_only_barbershop_ids(auth.uid()))
  OR has_role(auth.uid(), 'owner'::app_role)
);