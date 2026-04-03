-- ============================================================
-- SECURITY FIX: Restrict overly permissive RLS policies
-- ============================================================

-- 1. FIX: pedidos - Remove anon full SELECT
DROP POLICY IF EXISTS "Public can view pedido by id" ON public.pedidos;

-- 2. FIX: appointments - Replace overly permissive public SELECT
DROP POLICY IF EXISTS "Anyone can check appointment availability" ON public.appointments;

CREATE POLICY "Public can check slot availability"
ON public.appointments
FOR SELECT
TO public
USING (status NOT IN ('cancelled'));

-- 3. FIX: push_subscriptions - Remove public read
DROP POLICY IF EXISTS "Anyone can read push subscriptions" ON public.push_subscriptions;

CREATE POLICY "Tenant admins can view push_subscriptions"
ON public.push_subscriptions
FOR SELECT
TO authenticated
USING (
  barbershop_id IN (SELECT get_user_barbershop_ids(auth.uid()))
  OR has_role(auth.uid(), 'owner'::app_role)
);

-- 4. FIX: owner_settings - Remove public read
DROP POLICY IF EXISTS "Anyone can view settings" ON public.owner_settings;

CREATE POLICY "Owner can view settings"
ON public.owner_settings
FOR SELECT
TO authenticated
USING (has_role(auth.uid(), 'owner'::app_role));

-- 5. FIX: rate_limits - Enable RLS (default deny, only SECURITY DEFINER functions access it)
ALTER TABLE public.rate_limits ENABLE ROW LEVEL SECURITY;

-- 6. FIX: webhook_events - Enable RLS and restrict
ALTER TABLE public.webhook_events ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Owner can view webhook_events"
ON public.webhook_events
FOR SELECT
TO authenticated
USING (has_role(auth.uid(), 'owner'::app_role));

-- 7. FIX: Privilege escalation - Create admin-only barbershop IDs function
CREATE OR REPLACE FUNCTION public.get_admin_barbershop_ids(_user_id uuid)
RETURNS SETOF uuid
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $$
  SELECT barbershop_id FROM public.user_barbershops 
  WHERE user_id = _user_id AND role IN ('admin', 'owner', 'staff')
$$;

-- Update sensitive table policies to use get_admin_barbershop_ids

-- financial_accounts
DROP POLICY IF EXISTS "Tenant admins can view financial_accounts" ON public.financial_accounts;
CREATE POLICY "Tenant admins can view financial_accounts"
ON public.financial_accounts FOR SELECT TO authenticated
USING (barbershop_id IN (SELECT get_admin_barbershop_ids(auth.uid())) OR has_role(auth.uid(), 'owner'::app_role));

-- comandas
DROP POLICY IF EXISTS "Tenant admins can view comandas" ON public.comandas;
CREATE POLICY "Tenant admins can view comandas"
ON public.comandas FOR SELECT TO authenticated
USING (barbershop_id IN (SELECT get_admin_barbershop_ids(auth.uid())) OR has_role(auth.uid(), 'owner'::app_role));

DROP POLICY IF EXISTS "Tenant admins can insert comandas" ON public.comandas;
CREATE POLICY "Tenant admins can insert comandas"
ON public.comandas FOR INSERT TO authenticated
WITH CHECK (barbershop_id IN (SELECT get_admin_barbershop_ids(auth.uid())) OR has_role(auth.uid(), 'owner'::app_role));

DROP POLICY IF EXISTS "Tenant admins can update comandas" ON public.comandas;
CREATE POLICY "Tenant admins can update comandas"
ON public.comandas FOR UPDATE TO authenticated
USING (barbershop_id IN (SELECT get_admin_barbershop_ids(auth.uid())) OR has_role(auth.uid(), 'owner'::app_role));

DROP POLICY IF EXISTS "Tenant admins can delete comandas" ON public.comandas;
CREATE POLICY "Tenant admins can delete comandas"
ON public.comandas FOR DELETE TO authenticated
USING (barbershop_id IN (SELECT get_admin_barbershop_ids(auth.uid())) OR has_role(auth.uid(), 'owner'::app_role));

-- whatsapp_events
DROP POLICY IF EXISTS "Tenant admins can view whatsapp_events" ON public.whatsapp_events;
CREATE POLICY "Tenant admins can view whatsapp_events"
ON public.whatsapp_events FOR SELECT TO authenticated
USING (barbershop_id IN (SELECT get_admin_barbershop_ids(auth.uid())) OR has_role(auth.uid(), 'owner'::app_role));

-- whatsapp_messages
DROP POLICY IF EXISTS "Tenant admins can view whatsapp_messages" ON public.whatsapp_messages;
CREATE POLICY "Tenant admins can view whatsapp_messages"
ON public.whatsapp_messages FOR SELECT TO authenticated
USING (barbershop_id IN (SELECT get_admin_barbershop_ids(auth.uid())) OR has_role(auth.uid(), 'owner'::app_role));

-- job_queue
DROP POLICY IF EXISTS "Tenant admins can view job_queue" ON public.job_queue;
CREATE POLICY "Tenant admins can view job_queue"
ON public.job_queue FOR SELECT TO authenticated
USING (barbershop_id IN (SELECT get_admin_barbershop_ids(auth.uid())) OR has_role(auth.uid(), 'owner'::app_role));

-- integrations
DROP POLICY IF EXISTS "Tenant admin can manage own integrations" ON public.integrations;
CREATE POLICY "Tenant admin can manage own integrations"
ON public.integrations FOR ALL TO authenticated
USING (barbershop_id IN (SELECT get_admin_barbershop_ids(auth.uid())))
WITH CHECK (barbershop_id IN (SELECT get_admin_barbershop_ids(auth.uid())));

-- payment_logs
DROP POLICY IF EXISTS "Tenant admins can view payment_logs" ON public.payment_logs;
CREATE POLICY "Tenant admins can view payment_logs"
ON public.payment_logs FOR SELECT TO authenticated
USING (barbershop_id IN (SELECT get_admin_barbershop_ids(auth.uid())) OR has_role(auth.uid(), 'owner'::app_role));

-- pedidos (authenticated view)
DROP POLICY IF EXISTS "Authenticated users can view tenant pedidos" ON public.pedidos;
CREATE POLICY "Authenticated users can view tenant pedidos"
ON public.pedidos FOR SELECT TO authenticated
USING (barbershop_id IN (SELECT get_admin_barbershop_ids(auth.uid())) OR has_role(auth.uid(), 'owner'::app_role));

-- notification_logs
DROP POLICY IF EXISTS "Tenant admins can view notification_logs" ON public.notification_logs;
CREATE POLICY "Tenant admins can view notification_logs"
ON public.notification_logs FOR SELECT TO authenticated
USING (barbershop_id IN (SELECT get_admin_barbershop_ids(auth.uid())) OR has_role(auth.uid(), 'owner'::app_role));