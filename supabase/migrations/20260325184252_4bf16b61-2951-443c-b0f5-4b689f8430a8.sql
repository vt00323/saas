
-- Create unified integrations table for multi-tenant configs
CREATE TABLE IF NOT EXISTS public.integrations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  barbershop_id uuid NOT NULL REFERENCES public.barbershops(id) ON DELETE CASCADE,
  type text NOT NULL,
  config jsonb NOT NULL DEFAULT '{}'::jsonb,
  status text NOT NULL DEFAULT 'active',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(barbershop_id, type)
);

-- Enable RLS
ALTER TABLE public.integrations ENABLE ROW LEVEL SECURITY;

-- Owner can manage all integrations
CREATE POLICY "Owner can manage all integrations"
ON public.integrations
FOR ALL
TO authenticated
USING (has_role(auth.uid(), 'owner'))
WITH CHECK (has_role(auth.uid(), 'owner'));

-- Tenant admins can manage their own integrations
CREATE POLICY "Tenant admin can manage own integrations"
ON public.integrations
FOR ALL
TO authenticated
USING (barbershop_id IN (SELECT get_user_barbershop_ids(auth.uid())))
WITH CHECK (barbershop_id IN (SELECT get_user_barbershop_ids(auth.uid())));

-- Updated_at trigger
CREATE TRIGGER update_integrations_updated_at
  BEFORE UPDATE ON public.integrations
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

-- Migrate existing payment_integrations data into integrations table
INSERT INTO public.integrations (barbershop_id, type, config, status)
SELECT 
  pi.barbershop_id,
  'mercado_pago',
  jsonb_build_object(
    'access_token', pi.access_token,
    'public_key', COALESCE(pi.public_key, ''),
    'webhook_secret', COALESCE(pi.webhook_secret, '')
  ),
  pi.status
FROM public.payment_integrations pi
WHERE pi.status = 'connected'
ON CONFLICT (barbershop_id, type) DO NOTHING;
