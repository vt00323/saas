
-- Rate limits table for persistent rate limiting
CREATE TABLE public.rate_limits (
  key TEXT PRIMARY KEY,
  count INTEGER NOT NULL DEFAULT 1,
  reset_at TIMESTAMPTZ NOT NULL
);

-- Auto-cleanup old entries
CREATE INDEX idx_rate_limits_reset_at ON public.rate_limits (reset_at);

-- Webhook events for idempotency
CREATE TABLE public.webhook_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  payment_id TEXT NOT NULL,
  action TEXT NOT NULL,
  processed_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (payment_id, action)
);

CREATE INDEX idx_webhook_events_payment_id ON public.webhook_events (payment_id);

-- RLS: only service_role should access these (edge functions use service_role)
ALTER TABLE public.rate_limits ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.webhook_events ENABLE ROW LEVEL SECURITY;

-- No public policies - only service_role can access
