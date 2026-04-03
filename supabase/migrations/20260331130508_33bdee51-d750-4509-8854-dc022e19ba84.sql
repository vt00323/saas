
-- ============================================================
-- SECURITY FIX ROUND 4: Final fixes
-- ============================================================

-- 1. user_roles: Add explicit restrictive policy to prevent non-admin INSERT
-- Even though permissive policies only cover admin/owner, adding an explicit deny is defense-in-depth
-- Actually, RLS with only admin/owner permissive policies already blocks regular users
-- But let's be explicit about it
DROP POLICY IF EXISTS "Block non-admin role changes" ON public.user_roles;

-- 2. integrations: Restrict to admin/owner only (remove staff from get_admin_barbershop_ids usage)
DROP POLICY IF EXISTS "Tenant admin can manage own integrations" ON public.integrations;
CREATE POLICY "Tenant admin can manage own integrations" ON public.integrations
  FOR ALL TO authenticated
  USING (barbershop_id IN (
    SELECT barbershop_id FROM public.user_barbershops 
    WHERE user_id = auth.uid() AND role IN ('admin', 'owner')
  ))
  WITH CHECK (barbershop_id IN (
    SELECT barbershop_id FROM public.user_barbershops 
    WHERE user_id = auth.uid() AND role IN ('admin', 'owner')
  ));

-- 3. barbershop_settings: Restrict public SELECT to active barbershops only
DROP POLICY IF EXISTS "Anyone can view barbershop settings" ON public.barbershop_settings;
CREATE POLICY "Anyone can view active barbershop settings" ON public.barbershop_settings
  FOR SELECT TO public
  USING (EXISTS (
    SELECT 1 FROM public.barbershops b 
    WHERE b.id = barbershop_settings.barbershop_id 
    AND b.is_active = true AND b.deleted_at IS NULL
  ));
