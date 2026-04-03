
-- 1. Create secure tenant_api_keys table
CREATE TABLE IF NOT EXISTS public.tenant_api_keys (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  barbershop_id uuid NOT NULL REFERENCES public.barbershops(id) ON DELETE CASCADE,
  api_key text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(barbershop_id)
);

-- 2. Enable RLS
ALTER TABLE public.tenant_api_keys ENABLE ROW LEVEL SECURITY;

-- 3. Only tenant admins can manage their keys (NO public access)
CREATE POLICY "Tenant admins can manage own api keys"
ON public.tenant_api_keys
FOR ALL
TO authenticated
USING (
  barbershop_id IN (SELECT get_user_barbershop_ids(auth.uid()))
  OR has_role(auth.uid(), 'owner')
)
WITH CHECK (
  barbershop_id IN (SELECT get_user_barbershop_ids(auth.uid()))
  OR has_role(auth.uid(), 'owner')
);

-- 4. Migrate existing api_keys from barbershop_settings
INSERT INTO public.tenant_api_keys (barbershop_id, api_key)
SELECT barbershop_id, api_key
FROM public.barbershop_settings
WHERE api_key IS NOT NULL
ON CONFLICT (barbershop_id) DO NOTHING;

-- 5. Remove api_key from barbershop_settings (no longer needed, prevents exposure)
ALTER TABLE public.barbershop_settings DROP COLUMN IF EXISTS api_key;

-- 6. Add RLS policies on vapid_keys (currently has RLS enabled but no policies = locked to service_role only, which is correct, but let's add explicit admin read)
CREATE POLICY "Only owner can view vapid_keys"
ON public.vapid_keys
FOR SELECT
TO authenticated
USING (has_role(auth.uid(), 'owner'));

-- 7. Fix whatsapp_messages: add barbershop_id for tenant isolation
ALTER TABLE public.whatsapp_messages
ADD COLUMN IF NOT EXISTS barbershop_id uuid REFERENCES public.barbershops(id);

-- 8. Update whatsapp_messages RLS to be tenant-aware
DROP POLICY IF EXISTS "Tenant admins can view whatsapp_messages" ON public.whatsapp_messages;
CREATE POLICY "Tenant admins can view whatsapp_messages"
ON public.whatsapp_messages
FOR SELECT
TO authenticated
USING (
  barbershop_id IN (SELECT get_user_barbershop_ids(auth.uid()))
  OR has_role(auth.uid(), 'owner')
);

-- 9. Update timestamp trigger for tenant_api_keys
CREATE TRIGGER update_tenant_api_keys_updated_at
  BEFORE UPDATE ON public.tenant_api_keys
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();
