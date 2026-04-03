
-- 1. Add RLS policies to vapid_keys (restrict to owner only)
CREATE POLICY "Owner can view vapid_keys"
ON public.vapid_keys FOR SELECT
TO authenticated
USING (public.has_role(auth.uid(), 'owner'));

CREATE POLICY "Owner can manage vapid_keys"
ON public.vapid_keys FOR ALL
TO authenticated
USING (public.has_role(auth.uid(), 'owner'))
WITH CHECK (public.has_role(auth.uid(), 'owner'));

-- 2. Add RLS policies to whatsapp_messages
ALTER TABLE public.whatsapp_messages ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Tenant admins can view whatsapp_messages"
ON public.whatsapp_messages FOR SELECT
TO authenticated
USING (
  barbershop_id IN (SELECT public.get_admin_barbershop_ids(auth.uid()))
  OR public.has_role(auth.uid(), 'owner')
);

CREATE POLICY "Deny anon access to whatsapp_messages"
ON public.whatsapp_messages FOR ALL
TO anon
USING (false);

-- 3. Add RLS policies to whatsapp_events
ALTER TABLE public.whatsapp_events ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Tenant admins can view whatsapp_events"
ON public.whatsapp_events FOR SELECT
TO authenticated
USING (
  barbershop_id IN (SELECT public.get_admin_barbershop_ids(auth.uid()))
  OR public.has_role(auth.uid(), 'owner')
);

CREATE POLICY "Deny anon access to whatsapp_events"
ON public.whatsapp_events FOR ALL
TO anon
USING (false);

-- 4. Add RLS policies to webhook_events (if exists)
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_tables WHERE schemaname='public' AND tablename='webhook_events') THEN
    EXECUTE 'ALTER TABLE public.webhook_events ENABLE ROW LEVEL SECURITY';
    EXECUTE 'CREATE POLICY "Owner can view webhook_events" ON public.webhook_events FOR SELECT TO authenticated USING (public.has_role(auth.uid(), ''owner''))';
  END IF;
END $$;

-- 5. Ensure profiles trigger exists to protect sensitive fields
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'protect_profile_sensitive_fields_trigger') THEN
    CREATE TRIGGER protect_profile_sensitive_fields_trigger
      BEFORE UPDATE ON public.profiles
      FOR EACH ROW
      EXECUTE FUNCTION public.protect_profile_sensitive_fields();
  END IF;
END $$;
