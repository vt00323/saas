
-- 1. Tighten push_subscriptions INSERT: require barbershop_id to exist
DROP POLICY IF EXISTS "Anyone can insert push subscriptions" ON public.push_subscriptions;
CREATE POLICY "Authenticated can insert push subscriptions"
ON public.push_subscriptions
FOR INSERT
TO authenticated
WITH CHECK (
  EXISTS (SELECT 1 FROM public.barbershops WHERE id = barbershop_id AND is_active = true AND deleted_at IS NULL)
);

-- 2. Tighten whatsapp_messages INSERT: only service_role should insert (via edge functions)
-- The current policy allows anyone with auth to insert, but messages come from edge functions using service_role
DROP POLICY IF EXISTS "Service role can insert whatsapp messages" ON public.whatsapp_messages;
-- No new INSERT policy needed — service_role bypasses RLS

-- 3. Tighten pedidos INSERT: require valid barbershop
DROP POLICY IF EXISTS "Anyone can create pedidos" ON public.pedidos;
CREATE POLICY "Anyone can create pedidos for active barbershops"
ON public.pedidos
FOR INSERT
TO public
WITH CHECK (
  EXISTS (SELECT 1 FROM public.barbershops WHERE id = barbershop_id AND is_active = true AND deleted_at IS NULL)
);

-- 4. Add RLS policy for rate_limits — keep it service-role only (no user access)
-- Already correct: RLS enabled, no policies = only service_role can access

-- 5. Ensure webhook_events also has no public access (already correct)
