
-- ============================================================
-- SECURITY FIX: Replace get_user_barbershop_ids with get_admin_barbershop_ids
-- in all write-operation policies to prevent privilege escalation
-- ============================================================

-- 1. APPOINTMENTS - Fix write policies + restrict public SELECT
-- Drop overly permissive public SELECT and replace with column-restricted view approach
DROP POLICY IF EXISTS "Public can check slot availability" ON public.appointments;
CREATE POLICY "Public can check slot availability" ON public.appointments
  FOR SELECT TO public
  USING (status <> 'cancelled'::text AND user_id IS NULL AND guest_name IS NULL AND guest_phone IS NULL);

-- For authenticated users viewing their own appointments (already exists, keep)
-- For admin write policies: replace get_user_barbershop_ids
DROP POLICY IF EXISTS "Tenant admins can delete appointments" ON public.appointments;
CREATE POLICY "Tenant admins can delete appointments" ON public.appointments
  FOR DELETE TO authenticated
  USING (barbershop_id IN (SELECT get_admin_barbershop_ids(auth.uid())) OR has_role(auth.uid(), 'owner'::app_role));

DROP POLICY IF EXISTS "Tenant admins can update appointments" ON public.appointments;
CREATE POLICY "Tenant admins can update appointments" ON public.appointments
  FOR UPDATE TO authenticated
  USING (barbershop_id IN (SELECT get_admin_barbershop_ids(auth.uid())) OR has_role(auth.uid(), 'owner'::app_role));

DROP POLICY IF EXISTS "Tenant admins can view appointments" ON public.appointments;
CREATE POLICY "Tenant admins can view appointments" ON public.appointments
  FOR SELECT TO authenticated
  USING (barbershop_id IN (SELECT get_admin_barbershop_ids(auth.uid())) OR has_role(auth.uid(), 'owner'::app_role));

-- 2. BARBERS - Restrict public SELECT to hide phone, fix write policies
DROP POLICY IF EXISTS "Anyone can view barbers" ON public.barbers;
-- We can't do column-level RLS, so create a safe public policy
-- Phone is only needed by admins, but RLS can't filter columns.
-- We'll keep public SELECT but fix write policies.
CREATE POLICY "Anyone can view barbers" ON public.barbers
  FOR SELECT TO public USING (true);

DROP POLICY IF EXISTS "Tenant admins can delete barbers" ON public.barbers;
CREATE POLICY "Tenant admins can delete barbers" ON public.barbers
  FOR DELETE TO authenticated
  USING (barbershop_id IN (SELECT get_admin_barbershop_ids(auth.uid())) OR has_role(auth.uid(), 'owner'::app_role));

DROP POLICY IF EXISTS "Tenant admins can insert barbers" ON public.barbers;
CREATE POLICY "Tenant admins can insert barbers" ON public.barbers
  FOR INSERT TO authenticated
  WITH CHECK (barbershop_id IN (SELECT get_admin_barbershop_ids(auth.uid())) OR has_role(auth.uid(), 'owner'::app_role));

DROP POLICY IF EXISTS "Tenant admins can update barbers" ON public.barbers;
CREATE POLICY "Tenant admins can update barbers" ON public.barbers
  FOR UPDATE TO authenticated
  USING (barbershop_id IN (SELECT get_admin_barbershop_ids(auth.uid())) OR has_role(auth.uid(), 'owner'::app_role));

-- 3. SERVICES - Fix write policies
DROP POLICY IF EXISTS "Tenant admins can delete services" ON public.services;
CREATE POLICY "Tenant admins can delete services" ON public.services
  FOR DELETE TO authenticated
  USING (barbershop_id IN (SELECT get_admin_barbershop_ids(auth.uid())) OR has_role(auth.uid(), 'owner'::app_role));

DROP POLICY IF EXISTS "Tenant admins can insert services" ON public.services;
CREATE POLICY "Tenant admins can insert services" ON public.services
  FOR INSERT TO authenticated
  WITH CHECK (barbershop_id IN (SELECT get_admin_barbershop_ids(auth.uid())) OR has_role(auth.uid(), 'owner'::app_role));

DROP POLICY IF EXISTS "Tenant admins can update services" ON public.services;
CREATE POLICY "Tenant admins can update services" ON public.services
  FOR UPDATE TO authenticated
  USING (barbershop_id IN (SELECT get_admin_barbershop_ids(auth.uid())) OR has_role(auth.uid(), 'owner'::app_role));

-- 4. PRODUCTS - Fix write policies
DROP POLICY IF EXISTS "Tenant admins can delete products" ON public.products;
CREATE POLICY "Tenant admins can delete products" ON public.products
  FOR DELETE TO authenticated
  USING (barbershop_id IN (SELECT get_admin_barbershop_ids(auth.uid())) OR has_role(auth.uid(), 'owner'::app_role));

DROP POLICY IF EXISTS "Tenant admins can insert products" ON public.products;
CREATE POLICY "Tenant admins can insert products" ON public.products
  FOR INSERT TO authenticated
  WITH CHECK (barbershop_id IN (SELECT get_admin_barbershop_ids(auth.uid())) OR has_role(auth.uid(), 'owner'::app_role));

DROP POLICY IF EXISTS "Tenant admins can update products" ON public.products;
CREATE POLICY "Tenant admins can update products" ON public.products
  FOR UPDATE TO authenticated
  USING (barbershop_id IN (SELECT get_admin_barbershop_ids(auth.uid())) OR has_role(auth.uid(), 'owner'::app_role));

-- 5. BLOCKED_TIMES - Fix write policies
DROP POLICY IF EXISTS "Tenant admins can delete blocked_times" ON public.blocked_times;
CREATE POLICY "Tenant admins can delete blocked_times" ON public.blocked_times
  FOR DELETE TO authenticated
  USING (barbershop_id IN (SELECT get_admin_barbershop_ids(auth.uid())) OR has_role(auth.uid(), 'owner'::app_role));

DROP POLICY IF EXISTS "Tenant admins can insert blocked_times" ON public.blocked_times;
CREATE POLICY "Tenant admins can insert blocked_times" ON public.blocked_times
  FOR INSERT TO authenticated
  WITH CHECK (barbershop_id IN (SELECT get_admin_barbershop_ids(auth.uid())) OR has_role(auth.uid(), 'owner'::app_role));

DROP POLICY IF EXISTS "Tenant admins can update blocked_times" ON public.blocked_times;
CREATE POLICY "Tenant admins can update blocked_times" ON public.blocked_times
  FOR UPDATE TO authenticated
  USING (barbershop_id IN (SELECT get_admin_barbershop_ids(auth.uid())) OR has_role(auth.uid(), 'owner'::app_role));

-- 6. WORK_SCHEDULES - Fix write policies
DROP POLICY IF EXISTS "Tenant admins can delete work_schedules" ON public.work_schedules;
CREATE POLICY "Tenant admins can delete work_schedules" ON public.work_schedules
  FOR DELETE TO authenticated
  USING (barbershop_id IN (SELECT get_admin_barbershop_ids(auth.uid())) OR has_role(auth.uid(), 'owner'::app_role));

DROP POLICY IF EXISTS "Tenant admins can insert work_schedules" ON public.work_schedules;
CREATE POLICY "Tenant admins can insert work_schedules" ON public.work_schedules
  FOR INSERT TO authenticated
  WITH CHECK (barbershop_id IN (SELECT get_admin_barbershop_ids(auth.uid())) OR has_role(auth.uid(), 'owner'::app_role));

DROP POLICY IF EXISTS "Tenant admins can update work_schedules" ON public.work_schedules;
CREATE POLICY "Tenant admins can update work_schedules" ON public.work_schedules
  FOR UPDATE TO authenticated
  USING (barbershop_id IN (SELECT get_admin_barbershop_ids(auth.uid())) OR has_role(auth.uid(), 'owner'::app_role));

-- 7. RECURRING_APPOINTMENTS - Fix all policies
DROP POLICY IF EXISTS "Tenant admins can delete recurring_appointments" ON public.recurring_appointments;
CREATE POLICY "Tenant admins can delete recurring_appointments" ON public.recurring_appointments
  FOR DELETE TO authenticated
  USING (barbershop_id IN (SELECT get_admin_barbershop_ids(auth.uid())) OR has_role(auth.uid(), 'owner'::app_role));

DROP POLICY IF EXISTS "Tenant admins can insert recurring_appointments" ON public.recurring_appointments;
CREATE POLICY "Tenant admins can insert recurring_appointments" ON public.recurring_appointments
  FOR INSERT TO authenticated
  WITH CHECK (barbershop_id IN (SELECT get_admin_barbershop_ids(auth.uid())) OR has_role(auth.uid(), 'owner'::app_role));

DROP POLICY IF EXISTS "Tenant admins can update recurring_appointments" ON public.recurring_appointments;
CREATE POLICY "Tenant admins can update recurring_appointments" ON public.recurring_appointments
  FOR UPDATE TO authenticated
  USING (barbershop_id IN (SELECT get_admin_barbershop_ids(auth.uid())) OR has_role(auth.uid(), 'owner'::app_role));

DROP POLICY IF EXISTS "Tenant admins can view recurring_appointments" ON public.recurring_appointments;
CREATE POLICY "Tenant admins can view recurring_appointments" ON public.recurring_appointments
  FOR SELECT TO authenticated
  USING (barbershop_id IN (SELECT get_admin_barbershop_ids(auth.uid())) OR has_role(auth.uid(), 'owner'::app_role));

-- 8. NOTIFICATION_SETTINGS - Fix policies
DROP POLICY IF EXISTS "Tenant admins can manage notification_settings" ON public.notification_settings;
CREATE POLICY "Tenant admins can manage notification_settings" ON public.notification_settings
  FOR ALL TO authenticated
  USING (barbershop_id IN (SELECT get_admin_barbershop_ids(auth.uid())) OR has_role(auth.uid(), 'owner'::app_role))
  WITH CHECK (barbershop_id IN (SELECT get_admin_barbershop_ids(auth.uid())) OR has_role(auth.uid(), 'owner'::app_role));

-- 9. BARBERSHOP_SETTINGS - Fix write policies
DROP POLICY IF EXISTS "Tenant admins can insert barbershop_settings" ON public.barbershop_settings;
CREATE POLICY "Tenant admins can insert barbershop_settings" ON public.barbershop_settings
  FOR INSERT TO authenticated
  WITH CHECK (barbershop_id IN (SELECT get_admin_barbershop_ids(auth.uid())) OR has_role(auth.uid(), 'owner'::app_role));

DROP POLICY IF EXISTS "Tenant admins can update barbershop_settings" ON public.barbershop_settings;
CREATE POLICY "Tenant admins can update barbershop_settings" ON public.barbershop_settings
  FOR UPDATE TO authenticated
  USING (barbershop_id IN (SELECT get_admin_barbershop_ids(auth.uid())) OR has_role(auth.uid(), 'owner'::app_role));

-- 10. GALLERY_PHOTOS - Fix write policies
DROP POLICY IF EXISTS "Tenant admins can delete gallery_photos" ON public.gallery_photos;
CREATE POLICY "Tenant admins can delete gallery_photos" ON public.gallery_photos
  FOR DELETE TO authenticated
  USING (barbershop_id IN (SELECT get_admin_barbershop_ids(auth.uid())) OR has_role(auth.uid(), 'owner'::app_role));

DROP POLICY IF EXISTS "Tenant admins can insert gallery_photos" ON public.gallery_photos;
CREATE POLICY "Tenant admins can insert gallery_photos" ON public.gallery_photos
  FOR INSERT TO authenticated
  WITH CHECK (barbershop_id IN (SELECT get_admin_barbershop_ids(auth.uid())) OR has_role(auth.uid(), 'owner'::app_role));

DROP POLICY IF EXISTS "Tenant admins can update gallery_photos" ON public.gallery_photos;
CREATE POLICY "Tenant admins can update gallery_photos" ON public.gallery_photos
  FOR UPDATE TO authenticated
  USING (barbershop_id IN (SELECT get_admin_barbershop_ids(auth.uid())) OR has_role(auth.uid(), 'owner'::app_role));

-- 11. COMANDA_ITEMS - Fix policies (uses join to comandas)
DROP POLICY IF EXISTS "Tenant admins can delete comanda_items" ON public.comanda_items;
CREATE POLICY "Tenant admins can delete comanda_items" ON public.comanda_items
  FOR DELETE TO authenticated
  USING (EXISTS (SELECT 1 FROM comandas c WHERE c.id = comanda_items.comanda_id
    AND (c.barbershop_id IN (SELECT get_admin_barbershop_ids(auth.uid())) OR has_role(auth.uid(), 'owner'::app_role))));

DROP POLICY IF EXISTS "Tenant admins can insert comanda_items" ON public.comanda_items;
CREATE POLICY "Tenant admins can insert comanda_items" ON public.comanda_items
  FOR INSERT TO authenticated
  WITH CHECK (EXISTS (SELECT 1 FROM comandas c WHERE c.id = comanda_items.comanda_id
    AND (c.barbershop_id IN (SELECT get_admin_barbershop_ids(auth.uid())) OR has_role(auth.uid(), 'owner'::app_role))));

DROP POLICY IF EXISTS "Tenant admins can update comanda_items" ON public.comanda_items;
CREATE POLICY "Tenant admins can update comanda_items" ON public.comanda_items
  FOR UPDATE TO authenticated
  USING (EXISTS (SELECT 1 FROM comandas c WHERE c.id = comanda_items.comanda_id
    AND (c.barbershop_id IN (SELECT get_admin_barbershop_ids(auth.uid())) OR has_role(auth.uid(), 'owner'::app_role))));

DROP POLICY IF EXISTS "Tenant admins can view comanda_items" ON public.comanda_items;
CREATE POLICY "Tenant admins can view comanda_items" ON public.comanda_items
  FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM comandas c WHERE c.id = comanda_items.comanda_id
    AND (c.barbershop_id IN (SELECT get_admin_barbershop_ids(auth.uid())) OR has_role(auth.uid(), 'owner'::app_role))));

-- 12. PEDIDOS - Fix write policies
DROP POLICY IF EXISTS "Tenant admins can delete pedidos" ON public.pedidos;
CREATE POLICY "Tenant admins can delete pedidos" ON public.pedidos
  FOR DELETE TO authenticated
  USING (barbershop_id IN (SELECT get_admin_barbershop_ids(auth.uid())) OR has_role(auth.uid(), 'owner'::app_role));

DROP POLICY IF EXISTS "Tenant admins can update pedidos" ON public.pedidos;
CREATE POLICY "Tenant admins can update pedidos" ON public.pedidos
  FOR UPDATE TO authenticated
  USING (barbershop_id IN (SELECT get_admin_barbershop_ids(auth.uid())) OR has_role(auth.uid(), 'owner'::app_role));

-- 13. ADMIN_PLANS - Fix policies
DROP POLICY IF EXISTS "Tenant admins can manage admin_plans" ON public.admin_plans;
CREATE POLICY "Tenant admins can manage admin_plans" ON public.admin_plans
  FOR ALL TO authenticated
  USING (barbershop_id IN (SELECT get_admin_barbershop_ids(auth.uid())) OR has_role(auth.uid(), 'owner'::app_role))
  WITH CHECK (barbershop_id IN (SELECT get_admin_barbershop_ids(auth.uid())) OR has_role(auth.uid(), 'owner'::app_role));

-- 14. ACTIVITY_LOGS - Fix SELECT policy
DROP POLICY IF EXISTS "Tenant admins can view activity_logs" ON public.activity_logs;
CREATE POLICY "Tenant admins can view activity_logs" ON public.activity_logs
  FOR SELECT TO authenticated
  USING (barbershop_id IN (SELECT get_admin_barbershop_ids(auth.uid())) OR has_role(auth.uid(), 'owner'::app_role));

-- 15. PUSH_SUBSCRIPTIONS - Fix policies
DROP POLICY IF EXISTS "Tenant admins can delete push_subscriptions" ON public.push_subscriptions;
CREATE POLICY "Tenant admins can delete push_subscriptions" ON public.push_subscriptions
  FOR DELETE TO authenticated
  USING (barbershop_id IN (SELECT get_admin_barbershop_ids(auth.uid())) OR has_role(auth.uid(), 'owner'::app_role));

DROP POLICY IF EXISTS "Tenant admins can view push_subscriptions" ON public.push_subscriptions;
CREATE POLICY "Tenant admins can view push_subscriptions" ON public.push_subscriptions
  FOR SELECT TO authenticated
  USING (barbershop_id IN (SELECT get_admin_barbershop_ids(auth.uid())) OR has_role(auth.uid(), 'owner'::app_role));

-- 16. TENANT_API_KEYS - Fix SELECT policy
DROP POLICY IF EXISTS "Barbershop admin can view own api key" ON public.tenant_api_keys;
CREATE POLICY "Barbershop admin can view own api key" ON public.tenant_api_keys
  FOR SELECT TO authenticated
  USING (barbershop_id IN (SELECT get_admin_barbershop_ids(auth.uid())));

-- 17. BILLING read policies - Fix to admin only
DROP POLICY IF EXISTS "Tenant admin can view own billing" ON public.billing_subscriptions;
CREATE POLICY "Tenant admin can view own billing" ON public.billing_subscriptions
  FOR SELECT TO authenticated
  USING (barbershop_id IN (SELECT get_admin_barbershop_ids(auth.uid())));

DROP POLICY IF EXISTS "Tenant admin can view own invoices" ON public.billing_invoices;
CREATE POLICY "Tenant admin can view own invoices" ON public.billing_invoices
  FOR SELECT TO authenticated
  USING (barbershop_id IN (SELECT get_admin_barbershop_ids(auth.uid())));

DROP POLICY IF EXISTS "Tenant admin can view own payment methods" ON public.billing_payment_methods;
CREATE POLICY "Tenant admin can view own payment methods" ON public.billing_payment_methods
  FOR SELECT TO authenticated
  USING (barbershop_id IN (SELECT get_admin_barbershop_ids(auth.uid())));

-- 18. JOB_QUEUE - Fix SELECT policy
DROP POLICY IF EXISTS "Tenant admins can view own jobs" ON public.job_queue;
CREATE POLICY "Tenant admins can view own jobs" ON public.job_queue
  FOR SELECT TO authenticated
  USING (barbershop_id IN (SELECT get_admin_barbershop_ids(auth.uid())));

-- 19. REQUEST_LOGS - Fix SELECT policy
DROP POLICY IF EXISTS "Tenant admins can view own request_logs" ON public.request_logs;
CREATE POLICY "Tenant admins can view own request_logs" ON public.request_logs
  FOR SELECT TO authenticated
  USING (barbershop_id IN (SELECT get_admin_barbershop_ids(auth.uid())));

-- 20. RATE_LIMITS - Add restrictive RLS policies (service role only)
DROP POLICY IF EXISTS "Service role only" ON public.rate_limits;
CREATE POLICY "Deny all client access to rate_limits" ON public.rate_limits
  FOR ALL TO public USING (false);

-- 21. Create a secure view for public appointment slot checking
CREATE OR REPLACE VIEW public.available_slots AS
SELECT appointment_date, appointment_time, barber_id, barbershop_id
FROM public.appointments
WHERE status <> 'cancelled';
