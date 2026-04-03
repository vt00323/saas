
-- Create payment_integrations table for per-tenant Mercado Pago credentials
CREATE TABLE public.payment_integrations (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  barbershop_id UUID NOT NULL REFERENCES public.barbershops(id) ON DELETE CASCADE,
  provider TEXT NOT NULL DEFAULT 'mercado_pago',
  access_token TEXT NOT NULL,
  public_key TEXT,
  webhook_secret TEXT,
  status TEXT NOT NULL DEFAULT 'connected',
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  UNIQUE (barbershop_id, provider)
);

-- Enable RLS
ALTER TABLE public.payment_integrations ENABLE ROW LEVEL SECURITY;

-- Tenant admins can manage their own integrations
CREATE POLICY "Tenant admins can manage payment_integrations"
ON public.payment_integrations
FOR ALL TO authenticated
USING (
  barbershop_id IN (SELECT get_user_barbershop_ids(auth.uid()))
  OR has_role(auth.uid(), 'owner'::app_role)
)
WITH CHECK (
  barbershop_id IN (SELECT get_user_barbershop_ids(auth.uid()))
  OR has_role(auth.uid(), 'owner'::app_role)
);

-- Updated_at trigger
CREATE TRIGGER update_payment_integrations_updated_at
  BEFORE UPDATE ON public.payment_integrations
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

-- Create index for fast lookup
CREATE INDEX idx_payment_integrations_barbershop ON public.payment_integrations(barbershop_id, provider);
