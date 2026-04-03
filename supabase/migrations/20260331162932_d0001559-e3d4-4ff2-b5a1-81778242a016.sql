
-- 1. PEDIDOS: Restrict SELECT to admin/owner only (removes staff access to PIX QR codes, payment_id, client_email)
DROP POLICY IF EXISTS "Authenticated users can view tenant pedidos" ON public.pedidos;
CREATE POLICY "Admins can view tenant pedidos"
ON public.pedidos FOR SELECT TO authenticated
USING (
  barbershop_id IN (SELECT public.get_admin_only_barbershop_ids(auth.uid()))
  OR public.has_role(auth.uid(), 'owner'::app_role)
);

-- 2. PROFILES: Remove the old broad policy that included staff, keep the admin-only one
DROP POLICY IF EXISTS "Admins can view tenant profiles" ON public.profiles;

-- 3. BARBERS: Remove client policy that exposes phone column
DROP POLICY IF EXISTS "Clients can view active barbers" ON public.barbers;

-- Create a secure view for client-facing barber data (no phone)
CREATE OR REPLACE VIEW public.barbers_public AS
SELECT id, barbershop_id, name, photo_url, bio, is_active, is_available, unavailable_until, unavailable_message, ask_birth_date
FROM public.barbers
WHERE is_active = true;

GRANT SELECT ON public.barbers_public TO authenticated, anon;

-- 4. WHATSAPP_MESSAGES: Restrict to admin/owner only
DROP POLICY IF EXISTS "Tenant admins can view whatsapp_messages" ON public.whatsapp_messages;
CREATE POLICY "Admins can view whatsapp_messages"
ON public.whatsapp_messages FOR SELECT TO authenticated
USING (
  barbershop_id IN (SELECT public.get_admin_only_barbershop_ids(auth.uid()))
  OR public.has_role(auth.uid(), 'owner'::app_role)
);

-- 5. NOTIFICATION_LOGS: Remove duplicate policy that grants staff access
DROP POLICY IF EXISTS "Tenant admins can view notification_logs" ON public.notification_logs;
