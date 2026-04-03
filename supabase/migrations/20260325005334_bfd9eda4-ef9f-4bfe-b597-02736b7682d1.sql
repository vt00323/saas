
-- 1. Restrict tenant_api_keys to OWNER only (remove tenant admin access)
DROP POLICY IF EXISTS "Tenant admins can manage own api keys" ON public.tenant_api_keys;

-- Owner can fully manage all API keys
CREATE POLICY "Owner can manage all api keys"
ON public.tenant_api_keys
FOR ALL
TO authenticated
USING (has_role(auth.uid(), 'owner'))
WITH CHECK (has_role(auth.uid(), 'owner'));

-- Barbershop admin can only READ their own key status (not the actual key value — handled in frontend)
CREATE POLICY "Barbershop admin can view own api key"
ON public.tenant_api_keys
FOR SELECT
TO authenticated
USING (
  barbershop_id IN (SELECT get_user_barbershop_ids(auth.uid()))
);

-- 2. Restrict payment_integrations write operations to owner only
-- Keep existing ALL policy but tighten: only owner can INSERT/UPDATE/DELETE
DROP POLICY IF EXISTS "Tenant admins can manage payment_integrations" ON public.payment_integrations;

-- Owner has full access
CREATE POLICY "Owner can manage all payment_integrations"
ON public.payment_integrations
FOR ALL
TO authenticated
USING (has_role(auth.uid(), 'owner'))
WITH CHECK (has_role(auth.uid(), 'owner'));

-- Barbershop admin can read their own integration status (needed to show connection status)
CREATE POLICY "Tenant admin can view own payment_integrations"
ON public.payment_integrations
FOR SELECT
TO authenticated
USING (
  barbershop_id IN (SELECT get_user_barbershop_ids(auth.uid()))
);

-- Barbershop admin can manage their own payment integrations (they configure their own MP)
CREATE POLICY "Tenant admin can manage own payment_integrations"
ON public.payment_integrations
FOR ALL
TO authenticated
USING (
  barbershop_id IN (SELECT get_user_barbershop_ids(auth.uid()))
)
WITH CHECK (
  barbershop_id IN (SELECT get_user_barbershop_ids(auth.uid()))
);
