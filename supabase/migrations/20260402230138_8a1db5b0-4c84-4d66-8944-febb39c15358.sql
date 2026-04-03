
CREATE POLICY "Tenant admins can view own billing attempts"
ON public.billing_attempts
FOR SELECT
TO authenticated
USING (barbershop_id IN (SELECT public.get_admin_only_barbershop_ids(auth.uid())));
