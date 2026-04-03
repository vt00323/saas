
-- Table for Web Push subscriptions per barber
CREATE TABLE public.push_subscriptions (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  barber_id UUID NOT NULL REFERENCES public.barbers(id) ON DELETE CASCADE,
  endpoint TEXT NOT NULL UNIQUE,
  p256dh_key TEXT NOT NULL,
  auth_key TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.push_subscriptions ENABLE ROW LEVEL SECURITY;

-- Anyone can subscribe (barber subscribes from their own device)
CREATE POLICY "Anyone can insert push subscriptions" ON public.push_subscriptions FOR INSERT WITH CHECK (true);
-- Anyone can read (needed for frontend to check if already subscribed)
CREATE POLICY "Anyone can read push subscriptions" ON public.push_subscriptions FOR SELECT USING (true);
-- Admins can delete
CREATE POLICY "Admins can delete push subscriptions" ON public.push_subscriptions FOR DELETE USING (has_role(auth.uid(), 'admin'::app_role));

-- Table to store auto-generated VAPID keys
CREATE TABLE public.vapid_keys (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  public_key TEXT NOT NULL,
  private_key TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.vapid_keys ENABLE ROW LEVEL SECURITY;
-- No frontend RLS policies - only edge functions (service_role) access this table
