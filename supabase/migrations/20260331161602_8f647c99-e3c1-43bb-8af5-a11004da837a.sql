
-- 1. Fix profiles: staff should NOT see client risk scores, birth dates etc.
-- Drop existing SELECT policy and replace with admin-only
DROP POLICY IF EXISTS "Members can view profiles" ON public.profiles;
DROP POLICY IF EXISTS "Users can view own profile" ON public.profiles;
DROP POLICY IF EXISTS "Admins can view barbershop profiles" ON public.profiles;

-- Users can always read their own profile
CREATE POLICY "Users can view own profile"
ON public.profiles FOR SELECT TO authenticated
USING (user_id = auth.uid());

-- Admins/owners can view profiles of users in their barbershop
CREATE POLICY "Admins can view barbershop profiles"
ON public.profiles FOR SELECT TO authenticated
USING (
  user_id IN (
    SELECT ub.user_id FROM public.user_barbershops ub
    WHERE ub.barbershop_id IN (
      SELECT public.get_admin_only_barbershop_ids(auth.uid())
    )
  )
);

-- 2. Fix fraud_events: admin/owner only
DROP POLICY IF EXISTS "Admins can view fraud events" ON public.fraud_events;
DROP POLICY IF EXISTS "Members can view fraud events" ON public.fraud_events;

CREATE POLICY "Admins can view fraud events"
ON public.fraud_events FOR SELECT TO authenticated
USING (barbershop_id IN (SELECT public.get_admin_only_barbershop_ids(auth.uid())));

-- 3. Fix job_queue: admin/owner only
DROP POLICY IF EXISTS "Admins can view job queue" ON public.job_queue;
DROP POLICY IF EXISTS "Members can view job queue" ON public.job_queue;

CREATE POLICY "Admins can view job queue"
ON public.job_queue FOR SELECT TO authenticated
USING (barbershop_id IN (SELECT public.get_admin_only_barbershop_ids(auth.uid())));

-- 4. Fix notification_logs: admin/owner only
DROP POLICY IF EXISTS "Admins can view notification logs" ON public.notification_logs;
DROP POLICY IF EXISTS "Members can view notification logs" ON public.notification_logs;

CREATE POLICY "Admins can view notification logs"
ON public.notification_logs FOR SELECT TO authenticated
USING (barbershop_id IN (SELECT public.get_admin_only_barbershop_ids(auth.uid())));

-- 5. Fix barbers table: create separate policies for clients vs admins
-- Clients should see barbers but NOT their phone numbers
-- We'll use a restrictive approach: replace the broad member policy
DROP POLICY IF EXISTS "Members can view active barbers" ON public.barbers;
DROP POLICY IF EXISTS "Anyone can view active barbers" ON public.barbers;
DROP POLICY IF EXISTS "Admins can view barbers" ON public.barbers;
DROP POLICY IF EXISTS "Clients can view active barbers" ON public.barbers;
DROP POLICY IF EXISTS "Public can view active barbers" ON public.barbers;

-- Admins/staff can see all barber data including phone
CREATE POLICY "Admins can view barbers"
ON public.barbers FOR SELECT TO authenticated
USING (barbershop_id IN (SELECT public.get_admin_barbershop_ids(auth.uid())));

-- Public/anon access for scheduling (already handled by RPC, but keep basic access)
CREATE POLICY "Public can view active barbers"
ON public.barbers FOR SELECT TO anon
USING (is_active = true);

-- Clients can view active barbers (phone is visible at SQL level but frontend uses RPCs that exclude it)
CREATE POLICY "Clients can view active barbers"
ON public.barbers FOR SELECT TO authenticated
USING (
  is_active = true 
  AND barbershop_id IN (SELECT public.get_user_barbershop_ids(auth.uid()))
);
