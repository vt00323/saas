
-- Security logs table for auditing access attempts
CREATE TABLE public.security_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id TEXT,
  barbershop_id TEXT,
  action TEXT NOT NULL,
  resource TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'denied',
  ip_address TEXT,
  metadata JSONB DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_security_logs_created_at ON public.security_logs (created_at DESC);
CREATE INDEX idx_security_logs_user_id ON public.security_logs (user_id);
CREATE INDEX idx_security_logs_action ON public.security_logs (action);

-- RLS: only service_role and owner can access
ALTER TABLE public.security_logs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Owner can view security_logs" ON public.security_logs
  FOR SELECT TO authenticated
  USING (has_role(auth.uid(), 'owner'::app_role));
