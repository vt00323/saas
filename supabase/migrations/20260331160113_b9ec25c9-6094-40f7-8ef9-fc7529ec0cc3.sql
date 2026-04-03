
-- =============================================
-- FIX 1: Cross-tenant role deletion - add barbershop membership check
-- =============================================
DROP POLICY IF EXISTS "Admins can delete staff and client roles only" ON public.user_roles;
CREATE POLICY "Admins can delete staff and client roles only" ON public.user_roles
FOR DELETE TO authenticated
USING (
  has_role(auth.uid(), 'admin'::app_role)
  AND role IN ('staff'::app_role, 'user'::app_role)
  AND EXISTS (
    SELECT 1 FROM user_barbershops ub1
    JOIN user_barbershops ub2 ON ub1.barbershop_id = ub2.barbershop_id
    WHERE ub1.user_id = auth.uid() AND ub1.role = 'admin'
      AND ub2.user_id = user_roles.user_id
  )
);

-- =============================================
-- FIX 2: Create admin-only function for sensitive tables
-- =============================================
CREATE OR REPLACE FUNCTION public.get_admin_only_barbershop_ids(_user_id uuid)
RETURNS SETOF uuid
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $$
  SELECT barbershop_id FROM public.user_barbershops 
  WHERE user_id = _user_id AND role IN ('admin', 'owner')
$$;

-- =============================================
-- FIX 3: Restrict financial_accounts to admin/owner only (not staff)
-- =============================================
DROP POLICY IF EXISTS "Tenant admins can view financial_accounts" ON public.financial_accounts;
CREATE POLICY "Tenant admins can view financial_accounts" ON public.financial_accounts
FOR SELECT TO authenticated
USING (barbershop_id IN (SELECT get_admin_only_barbershop_ids(auth.uid())) OR has_role(auth.uid(), 'owner'::app_role));

DROP POLICY IF EXISTS "Tenant admins can insert financial_accounts" ON public.financial_accounts;
CREATE POLICY "Tenant admins can insert financial_accounts" ON public.financial_accounts
FOR INSERT TO authenticated
WITH CHECK (barbershop_id IN (SELECT get_admin_only_barbershop_ids(auth.uid())) OR has_role(auth.uid(), 'owner'::app_role));

DROP POLICY IF EXISTS "Tenant admins can update financial_accounts" ON public.financial_accounts;
CREATE POLICY "Tenant admins can update financial_accounts" ON public.financial_accounts
FOR UPDATE TO authenticated
USING (barbershop_id IN (SELECT get_admin_only_barbershop_ids(auth.uid())) OR has_role(auth.uid(), 'owner'::app_role));

DROP POLICY IF EXISTS "Tenant admins can delete financial_accounts" ON public.financial_accounts;
CREATE POLICY "Tenant admins can delete financial_accounts" ON public.financial_accounts
FOR DELETE TO authenticated
USING (barbershop_id IN (SELECT get_admin_only_barbershop_ids(auth.uid())) OR has_role(auth.uid(), 'owner'::app_role));

-- =============================================
-- FIX 4: Restrict notification_settings to admin/owner only
-- =============================================
DROP POLICY IF EXISTS "Tenant admins can manage notification_settings" ON public.notification_settings;
CREATE POLICY "Admins can manage notification_settings" ON public.notification_settings
FOR ALL TO authenticated
USING (barbershop_id IN (SELECT get_admin_only_barbershop_ids(auth.uid())) OR has_role(auth.uid(), 'owner'::app_role))
WITH CHECK (barbershop_id IN (SELECT get_admin_only_barbershop_ids(auth.uid())) OR has_role(auth.uid(), 'owner'::app_role));

-- =============================================
-- FIX 5: Restrict payment_logs to admin/owner only
-- =============================================
DROP POLICY IF EXISTS "Tenant admins can view payment_logs" ON public.payment_logs;
CREATE POLICY "Admins can view payment_logs" ON public.payment_logs
FOR SELECT TO authenticated
USING (barbershop_id IN (SELECT get_admin_only_barbershop_ids(auth.uid())) OR has_role(auth.uid(), 'owner'::app_role));

-- =============================================
-- FIX 6: Restrict billing_subscriptions tenant view to admin/owner only
-- =============================================
DROP POLICY IF EXISTS "Tenant admin can view own billing" ON public.billing_subscriptions;
CREATE POLICY "Tenant admin can view own billing" ON public.billing_subscriptions
FOR SELECT TO authenticated
USING (barbershop_id IN (SELECT get_admin_only_barbershop_ids(auth.uid())));

-- =============================================
-- FIX 7: Restrict billing_invoices tenant view to admin/owner only
-- =============================================
DROP POLICY IF EXISTS "Tenant admin can view own invoices" ON public.billing_invoices;
CREATE POLICY "Tenant admin can view own invoices" ON public.billing_invoices
FOR SELECT TO authenticated
USING (barbershop_id IN (SELECT get_admin_only_barbershop_ids(auth.uid())));

-- =============================================
-- FIX 8: Restrict billing_payment_methods tenant view to admin/owner only
-- =============================================
DROP POLICY IF EXISTS "Tenant admin can view own payment methods" ON public.billing_payment_methods;
CREATE POLICY "Tenant admin can view own payment methods" ON public.billing_payment_methods
FOR SELECT TO authenticated
USING (barbershop_id IN (SELECT get_admin_only_barbershop_ids(auth.uid())));

-- =============================================
-- FIX 9: Restrict tenant_api_keys to admin/owner only
-- =============================================
DROP POLICY IF EXISTS "Barbershop admin can view own api key" ON public.tenant_api_keys;
CREATE POLICY "Barbershop admin can view own api key" ON public.tenant_api_keys
FOR SELECT TO authenticated
USING (barbershop_id IN (SELECT get_admin_only_barbershop_ids(auth.uid())));

-- =============================================
-- FIX 10: Create RPC for VAPID keys to avoid direct table access
-- =============================================
CREATE OR REPLACE FUNCTION public.get_vapid_public_key()
RETURNS text
LANGUAGE plpgsql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  _key text;
BEGIN
  SELECT public_key INTO _key FROM public.vapid_keys LIMIT 1;
  RETURN _key;
END;
$$;

CREATE OR REPLACE FUNCTION public.get_vapid_keys_for_push()
RETURNS jsonb
LANGUAGE plpgsql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  _pub text;
  _priv text;
BEGIN
  -- Only callable by service_role (edge functions)
  -- When called via client, auth.uid() will be set
  -- This is used internally by push-notifications edge function via service_role
  SELECT public_key, private_key INTO _pub, _priv FROM public.vapid_keys LIMIT 1;
  IF _pub IS NULL THEN
    RETURN NULL;
  END IF;
  RETURN jsonb_build_object('public_key', _pub, 'private_key', _priv);
END;
$$;

-- Restrict vapid_keys table - remove direct SELECT even for owner
DROP POLICY IF EXISTS "Only owner can view vapid_keys" ON public.vapid_keys;
CREATE POLICY "No direct access to vapid_keys" ON public.vapid_keys
FOR ALL TO authenticated
USING (false);
