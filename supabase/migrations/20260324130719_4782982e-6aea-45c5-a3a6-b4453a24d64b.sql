
-- 1. Create helper function for tenant isolation
CREATE OR REPLACE FUNCTION public.get_user_barbershop_ids(_user_id uuid)
RETURNS SETOF uuid
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT barbershop_id FROM public.user_barbershops WHERE user_id = _user_id
$$;

-- 2. Clean orphan records (delete children first due to FK)
DELETE FROM public.notification_logs WHERE barbershop_id IS NULL;
DELETE FROM public.comanda_items WHERE comanda_id IN (SELECT id FROM public.comandas WHERE barbershop_id IS NULL);
DELETE FROM public.comandas WHERE barbershop_id IS NULL;
DELETE FROM public.push_subscriptions WHERE barbershop_id IS NULL;
DELETE FROM public.blocked_times WHERE barbershop_id IS NULL;
DELETE FROM public.work_schedules WHERE barbershop_id IS NULL;
DELETE FROM public.gallery_photos WHERE barbershop_id IS NULL;
DELETE FROM public.recurring_appointments WHERE barbershop_id IS NULL;
DELETE FROM public.pedidos WHERE barbershop_id IS NULL;
DELETE FROM public.appointments WHERE barbershop_id IS NULL;
DELETE FROM public.barbers WHERE barbershop_id IS NULL;
DELETE FROM public.services WHERE barbershop_id IS NULL;
DELETE FROM public.products WHERE barbershop_id IS NULL;
DELETE FROM public.financial_accounts WHERE barbershop_id IS NULL;
DELETE FROM public.notification_settings WHERE barbershop_id IS NULL;
DELETE FROM public.activity_logs WHERE barbershop_id IS NULL;
DELETE FROM public.barbershop_settings WHERE barbershop_id IS NULL;

-- 3. Set NOT NULL on barbershop_id columns
ALTER TABLE public.barbers ALTER COLUMN barbershop_id SET NOT NULL;
ALTER TABLE public.services ALTER COLUMN barbershop_id SET NOT NULL;
ALTER TABLE public.appointments ALTER COLUMN barbershop_id SET NOT NULL;
ALTER TABLE public.comandas ALTER COLUMN barbershop_id SET NOT NULL;
ALTER TABLE public.products ALTER COLUMN barbershop_id SET NOT NULL;
ALTER TABLE public.work_schedules ALTER COLUMN barbershop_id SET NOT NULL;
ALTER TABLE public.blocked_times ALTER COLUMN barbershop_id SET NOT NULL;
ALTER TABLE public.financial_accounts ALTER COLUMN barbershop_id SET NOT NULL;
ALTER TABLE public.notification_settings ALTER COLUMN barbershop_id SET NOT NULL;
ALTER TABLE public.gallery_photos ALTER COLUMN barbershop_id SET NOT NULL;
ALTER TABLE public.recurring_appointments ALTER COLUMN barbershop_id SET NOT NULL;
ALTER TABLE public.push_subscriptions ALTER COLUMN barbershop_id SET NOT NULL;
ALTER TABLE public.notification_logs ALTER COLUMN barbershop_id SET NOT NULL;
ALTER TABLE public.activity_logs ALTER COLUMN barbershop_id SET NOT NULL;
ALTER TABLE public.barbershop_settings ALTER COLUMN barbershop_id SET NOT NULL;
ALTER TABLE public.pedidos ALTER COLUMN barbershop_id SET NOT NULL;

-- 4. Drop old non-isolated RLS policies and create tenant-isolated ones

-- BARBERS
DROP POLICY IF EXISTS "Admins can delete barbers" ON public.barbers;
DROP POLICY IF EXISTS "Admins can insert barbers" ON public.barbers;
DROP POLICY IF EXISTS "Admins can update barbers" ON public.barbers;

CREATE POLICY "Tenant admins can insert barbers" ON public.barbers FOR INSERT TO authenticated
  WITH CHECK (barbershop_id IN (SELECT get_user_barbershop_ids(auth.uid())) OR has_role(auth.uid(), 'owner'));
CREATE POLICY "Tenant admins can update barbers" ON public.barbers FOR UPDATE TO authenticated
  USING (barbershop_id IN (SELECT get_user_barbershop_ids(auth.uid())) OR has_role(auth.uid(), 'owner'));
CREATE POLICY "Tenant admins can delete barbers" ON public.barbers FOR DELETE TO authenticated
  USING (barbershop_id IN (SELECT get_user_barbershop_ids(auth.uid())) OR has_role(auth.uid(), 'owner'));

-- SERVICES
DROP POLICY IF EXISTS "Admins can delete services" ON public.services;
DROP POLICY IF EXISTS "Admins can insert services" ON public.services;
DROP POLICY IF EXISTS "Admins can update services" ON public.services;

CREATE POLICY "Tenant admins can insert services" ON public.services FOR INSERT TO authenticated
  WITH CHECK (barbershop_id IN (SELECT get_user_barbershop_ids(auth.uid())) OR has_role(auth.uid(), 'owner'));
CREATE POLICY "Tenant admins can update services" ON public.services FOR UPDATE TO authenticated
  USING (barbershop_id IN (SELECT get_user_barbershop_ids(auth.uid())) OR has_role(auth.uid(), 'owner'));
CREATE POLICY "Tenant admins can delete services" ON public.services FOR DELETE TO authenticated
  USING (barbershop_id IN (SELECT get_user_barbershop_ids(auth.uid())) OR has_role(auth.uid(), 'owner'));

-- APPOINTMENTS
DROP POLICY IF EXISTS "Admins can delete appointments" ON public.appointments;
DROP POLICY IF EXISTS "Admins can update all appointments" ON public.appointments;
DROP POLICY IF EXISTS "Admins can view all appointments" ON public.appointments;

CREATE POLICY "Tenant admins can view appointments" ON public.appointments FOR SELECT TO authenticated
  USING (barbershop_id IN (SELECT get_user_barbershop_ids(auth.uid())) OR has_role(auth.uid(), 'owner'));
CREATE POLICY "Tenant admins can update appointments" ON public.appointments FOR UPDATE TO authenticated
  USING (barbershop_id IN (SELECT get_user_barbershop_ids(auth.uid())) OR has_role(auth.uid(), 'owner'));
CREATE POLICY "Tenant admins can delete appointments" ON public.appointments FOR DELETE TO authenticated
  USING (barbershop_id IN (SELECT get_user_barbershop_ids(auth.uid())) OR has_role(auth.uid(), 'owner'));

-- COMANDAS
DROP POLICY IF EXISTS "Admins can delete comandas" ON public.comandas;
DROP POLICY IF EXISTS "Admins can insert comandas" ON public.comandas;
DROP POLICY IF EXISTS "Admins can update comandas" ON public.comandas;
DROP POLICY IF EXISTS "Admins can view all comandas" ON public.comandas;

CREATE POLICY "Tenant admins can view comandas" ON public.comandas FOR SELECT TO authenticated
  USING (barbershop_id IN (SELECT get_user_barbershop_ids(auth.uid())) OR has_role(auth.uid(), 'owner'));
CREATE POLICY "Tenant admins can insert comandas" ON public.comandas FOR INSERT TO authenticated
  WITH CHECK (barbershop_id IN (SELECT get_user_barbershop_ids(auth.uid())) OR has_role(auth.uid(), 'owner'));
CREATE POLICY "Tenant admins can update comandas" ON public.comandas FOR UPDATE TO authenticated
  USING (barbershop_id IN (SELECT get_user_barbershop_ids(auth.uid())) OR has_role(auth.uid(), 'owner'));
CREATE POLICY "Tenant admins can delete comandas" ON public.comandas FOR DELETE TO authenticated
  USING (barbershop_id IN (SELECT get_user_barbershop_ids(auth.uid())) OR has_role(auth.uid(), 'owner'));

-- COMANDA_ITEMS
DROP POLICY IF EXISTS "Admins can delete comanda items" ON public.comanda_items;
DROP POLICY IF EXISTS "Admins can insert comanda items" ON public.comanda_items;
DROP POLICY IF EXISTS "Admins can update comanda items" ON public.comanda_items;
DROP POLICY IF EXISTS "Admins can view all comanda items" ON public.comanda_items;

CREATE POLICY "Tenant admins can view comanda_items" ON public.comanda_items FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM comandas c WHERE c.id = comanda_id AND (c.barbershop_id IN (SELECT get_user_barbershop_ids(auth.uid())) OR has_role(auth.uid(), 'owner'))));
CREATE POLICY "Tenant admins can insert comanda_items" ON public.comanda_items FOR INSERT TO authenticated
  WITH CHECK (EXISTS (SELECT 1 FROM comandas c WHERE c.id = comanda_id AND (c.barbershop_id IN (SELECT get_user_barbershop_ids(auth.uid())) OR has_role(auth.uid(), 'owner'))));
CREATE POLICY "Tenant admins can update comanda_items" ON public.comanda_items FOR UPDATE TO authenticated
  USING (EXISTS (SELECT 1 FROM comandas c WHERE c.id = comanda_id AND (c.barbershop_id IN (SELECT get_user_barbershop_ids(auth.uid())) OR has_role(auth.uid(), 'owner'))));
CREATE POLICY "Tenant admins can delete comanda_items" ON public.comanda_items FOR DELETE TO authenticated
  USING (EXISTS (SELECT 1 FROM comandas c WHERE c.id = comanda_id AND (c.barbershop_id IN (SELECT get_user_barbershop_ids(auth.uid())) OR has_role(auth.uid(), 'owner'))));

-- PRODUCTS
DROP POLICY IF EXISTS "Admins can delete products" ON public.products;
DROP POLICY IF EXISTS "Admins can insert products" ON public.products;
DROP POLICY IF EXISTS "Admins can update products" ON public.products;

CREATE POLICY "Tenant admins can insert products" ON public.products FOR INSERT TO authenticated
  WITH CHECK (barbershop_id IN (SELECT get_user_barbershop_ids(auth.uid())) OR has_role(auth.uid(), 'owner'));
CREATE POLICY "Tenant admins can update products" ON public.products FOR UPDATE TO authenticated
  USING (barbershop_id IN (SELECT get_user_barbershop_ids(auth.uid())) OR has_role(auth.uid(), 'owner'));
CREATE POLICY "Tenant admins can delete products" ON public.products FOR DELETE TO authenticated
  USING (barbershop_id IN (SELECT get_user_barbershop_ids(auth.uid())) OR has_role(auth.uid(), 'owner'));

-- WORK_SCHEDULES
DROP POLICY IF EXISTS "Admins can delete work schedules" ON public.work_schedules;
DROP POLICY IF EXISTS "Admins can insert work schedules" ON public.work_schedules;
DROP POLICY IF EXISTS "Admins can update work schedules" ON public.work_schedules;

CREATE POLICY "Tenant admins can insert work_schedules" ON public.work_schedules FOR INSERT TO authenticated
  WITH CHECK (barbershop_id IN (SELECT get_user_barbershop_ids(auth.uid())) OR has_role(auth.uid(), 'owner'));
CREATE POLICY "Tenant admins can update work_schedules" ON public.work_schedules FOR UPDATE TO authenticated
  USING (barbershop_id IN (SELECT get_user_barbershop_ids(auth.uid())) OR has_role(auth.uid(), 'owner'));
CREATE POLICY "Tenant admins can delete work_schedules" ON public.work_schedules FOR DELETE TO authenticated
  USING (barbershop_id IN (SELECT get_user_barbershop_ids(auth.uid())) OR has_role(auth.uid(), 'owner'));

-- BLOCKED_TIMES
DROP POLICY IF EXISTS "Admins can delete blocked times" ON public.blocked_times;
DROP POLICY IF EXISTS "Admins can insert blocked times" ON public.blocked_times;
DROP POLICY IF EXISTS "Admins can update blocked times" ON public.blocked_times;

CREATE POLICY "Tenant admins can insert blocked_times" ON public.blocked_times FOR INSERT TO authenticated
  WITH CHECK (barbershop_id IN (SELECT get_user_barbershop_ids(auth.uid())) OR has_role(auth.uid(), 'owner'));
CREATE POLICY "Tenant admins can update blocked_times" ON public.blocked_times FOR UPDATE TO authenticated
  USING (barbershop_id IN (SELECT get_user_barbershop_ids(auth.uid())) OR has_role(auth.uid(), 'owner'));
CREATE POLICY "Tenant admins can delete blocked_times" ON public.blocked_times FOR DELETE TO authenticated
  USING (barbershop_id IN (SELECT get_user_barbershop_ids(auth.uid())) OR has_role(auth.uid(), 'owner'));

-- FINANCIAL_ACCOUNTS
DROP POLICY IF EXISTS "Admins can delete financial accounts" ON public.financial_accounts;
DROP POLICY IF EXISTS "Admins can insert financial accounts" ON public.financial_accounts;
DROP POLICY IF EXISTS "Admins can update financial accounts" ON public.financial_accounts;
DROP POLICY IF EXISTS "Admins can view all financial accounts" ON public.financial_accounts;

CREATE POLICY "Tenant admins can view financial_accounts" ON public.financial_accounts FOR SELECT TO authenticated
  USING (barbershop_id IN (SELECT get_user_barbershop_ids(auth.uid())) OR has_role(auth.uid(), 'owner'));
CREATE POLICY "Tenant admins can insert financial_accounts" ON public.financial_accounts FOR INSERT TO authenticated
  WITH CHECK (barbershop_id IN (SELECT get_user_barbershop_ids(auth.uid())) OR has_role(auth.uid(), 'owner'));
CREATE POLICY "Tenant admins can update financial_accounts" ON public.financial_accounts FOR UPDATE TO authenticated
  USING (barbershop_id IN (SELECT get_user_barbershop_ids(auth.uid())) OR has_role(auth.uid(), 'owner'));
CREATE POLICY "Tenant admins can delete financial_accounts" ON public.financial_accounts FOR DELETE TO authenticated
  USING (barbershop_id IN (SELECT get_user_barbershop_ids(auth.uid())) OR has_role(auth.uid(), 'owner'));

-- NOTIFICATION_SETTINGS
DROP POLICY IF EXISTS "Admins can manage notification settings" ON public.notification_settings;

CREATE POLICY "Tenant admins can manage notification_settings" ON public.notification_settings FOR ALL TO authenticated
  USING (barbershop_id IN (SELECT get_user_barbershop_ids(auth.uid())) OR has_role(auth.uid(), 'owner'))
  WITH CHECK (barbershop_id IN (SELECT get_user_barbershop_ids(auth.uid())) OR has_role(auth.uid(), 'owner'));

-- GALLERY_PHOTOS
DROP POLICY IF EXISTS "Admins can delete gallery photos" ON public.gallery_photos;
DROP POLICY IF EXISTS "Admins can insert gallery photos" ON public.gallery_photos;
DROP POLICY IF EXISTS "Admins can update gallery photos" ON public.gallery_photos;

CREATE POLICY "Tenant admins can insert gallery_photos" ON public.gallery_photos FOR INSERT TO authenticated
  WITH CHECK (barbershop_id IN (SELECT get_user_barbershop_ids(auth.uid())) OR has_role(auth.uid(), 'owner'));
CREATE POLICY "Tenant admins can update gallery_photos" ON public.gallery_photos FOR UPDATE TO authenticated
  USING (barbershop_id IN (SELECT get_user_barbershop_ids(auth.uid())) OR has_role(auth.uid(), 'owner'));
CREATE POLICY "Tenant admins can delete gallery_photos" ON public.gallery_photos FOR DELETE TO authenticated
  USING (barbershop_id IN (SELECT get_user_barbershop_ids(auth.uid())) OR has_role(auth.uid(), 'owner'));

-- RECURRING_APPOINTMENTS
DROP POLICY IF EXISTS "Admins can delete recurring appointments" ON public.recurring_appointments;
DROP POLICY IF EXISTS "Admins can insert recurring appointments" ON public.recurring_appointments;
DROP POLICY IF EXISTS "Admins can update recurring appointments" ON public.recurring_appointments;
DROP POLICY IF EXISTS "Admins can view all recurring appointments" ON public.recurring_appointments;

CREATE POLICY "Tenant admins can view recurring_appointments" ON public.recurring_appointments FOR SELECT TO authenticated
  USING (barbershop_id IN (SELECT get_user_barbershop_ids(auth.uid())) OR has_role(auth.uid(), 'owner'));
CREATE POLICY "Tenant admins can insert recurring_appointments" ON public.recurring_appointments FOR INSERT TO authenticated
  WITH CHECK (barbershop_id IN (SELECT get_user_barbershop_ids(auth.uid())) OR has_role(auth.uid(), 'owner'));
CREATE POLICY "Tenant admins can update recurring_appointments" ON public.recurring_appointments FOR UPDATE TO authenticated
  USING (barbershop_id IN (SELECT get_user_barbershop_ids(auth.uid())) OR has_role(auth.uid(), 'owner'));
CREATE POLICY "Tenant admins can delete recurring_appointments" ON public.recurring_appointments FOR DELETE TO authenticated
  USING (barbershop_id IN (SELECT get_user_barbershop_ids(auth.uid())) OR has_role(auth.uid(), 'owner'));

-- NOTIFICATION_LOGS
DROP POLICY IF EXISTS "Admins can view notification logs" ON public.notification_logs;

CREATE POLICY "Tenant admins can view notification_logs" ON public.notification_logs FOR SELECT TO authenticated
  USING (barbershop_id IN (SELECT get_user_barbershop_ids(auth.uid())) OR has_role(auth.uid(), 'owner'));

-- ACTIVITY_LOGS
DROP POLICY IF EXISTS "Admins can view all activity logs" ON public.activity_logs;

CREATE POLICY "Tenant admins can view activity_logs" ON public.activity_logs FOR SELECT TO authenticated
  USING (barbershop_id IN (SELECT get_user_barbershop_ids(auth.uid())) OR has_role(auth.uid(), 'owner'));

-- BARBERSHOP_SETTINGS
DROP POLICY IF EXISTS "Admins can insert barbershop settings" ON public.barbershop_settings;
DROP POLICY IF EXISTS "Admins can update barbershop settings" ON public.barbershop_settings;

CREATE POLICY "Tenant admins can insert barbershop_settings" ON public.barbershop_settings FOR INSERT TO authenticated
  WITH CHECK (barbershop_id IN (SELECT get_user_barbershop_ids(auth.uid())) OR has_role(auth.uid(), 'owner'));
CREATE POLICY "Tenant admins can update barbershop_settings" ON public.barbershop_settings FOR UPDATE TO authenticated
  USING (barbershop_id IN (SELECT get_user_barbershop_ids(auth.uid())) OR has_role(auth.uid(), 'owner'));

-- WHATSAPP_MESSAGES
DROP POLICY IF EXISTS "Admins can view whatsapp messages" ON public.whatsapp_messages;

CREATE POLICY "Tenant admins can view whatsapp_messages" ON public.whatsapp_messages FOR SELECT TO authenticated
  USING (has_role(auth.uid(), 'admin') OR has_role(auth.uid(), 'owner'));

-- PUSH_SUBSCRIPTIONS
DROP POLICY IF EXISTS "Admins can delete push subscriptions" ON public.push_subscriptions;

CREATE POLICY "Tenant admins can delete push_subscriptions" ON public.push_subscriptions FOR DELETE TO authenticated
  USING (barbershop_id IN (SELECT get_user_barbershop_ids(auth.uid())) OR has_role(auth.uid(), 'owner'));
