
-- Table: owner_logs (auditoria de eventos do SaaS)
CREATE TABLE public.owner_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  barbershop_id uuid REFERENCES public.barbershops(id) ON DELETE SET NULL,
  event_type text NOT NULL,
  description text NOT NULL,
  metadata jsonb NOT NULL DEFAULT '{}',
  actor text NOT NULL DEFAULT 'owner',
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.owner_logs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Owner can view logs"
  ON public.owner_logs FOR SELECT
  USING (public.has_role(auth.uid(), 'owner'));

CREATE POLICY "Owner can insert logs"
  ON public.owner_logs FOR INSERT
  WITH CHECK (public.has_role(auth.uid(), 'owner'));

CREATE INDEX idx_owner_logs_created ON public.owner_logs(created_at DESC);
CREATE INDEX idx_owner_logs_event ON public.owner_logs(event_type);

-- Table: owner_settings (configurações globais key-value)
CREATE TABLE public.owner_settings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  key text UNIQUE NOT NULL,
  value text,
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.owner_settings ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can view settings"
  ON public.owner_settings FOR SELECT
  USING (true);

CREATE POLICY "Owner can manage settings"
  ON public.owner_settings FOR ALL
  USING (public.has_role(auth.uid(), 'owner'))
  WITH CHECK (public.has_role(auth.uid(), 'owner'));

-- Seed initial settings
INSERT INTO public.owner_settings (key, value) VALUES
  ('default_plan_id', NULL),
  ('trial_days', '7'),
  ('grace_period_days', '5'),
  ('billing_contact_whatsapp', ''),
  ('allow_manual_payments', 'true'),
  ('public_brand_name', 'BarberBook SaaS'),
  ('support_contact', ''),
  ('auto_block_enabled', 'true');
