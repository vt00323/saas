
-- 1. billing_subscriptions table
CREATE TABLE public.billing_subscriptions (
  barbershop_id uuid PRIMARY KEY REFERENCES public.barbershops(id) ON DELETE CASCADE,
  plan_name text NOT NULL DEFAULT 'basic',
  status text NOT NULL DEFAULT 'active',
  amount numeric NOT NULL DEFAULT 0,
  due_date date,
  paid_at timestamptz,
  pix_qr_code text,
  pix_key text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.billing_subscriptions ENABLE ROW LEVEL SECURITY;

-- Owner can manage all
CREATE POLICY "Owner can manage billing_subscriptions"
  ON public.billing_subscriptions FOR ALL
  TO authenticated
  USING (has_role(auth.uid(), 'owner'::app_role))
  WITH CHECK (has_role(auth.uid(), 'owner'::app_role));

-- Tenant admin can view own
CREATE POLICY "Tenant admin can view own billing"
  ON public.billing_subscriptions FOR SELECT
  TO authenticated
  USING (barbershop_id IN (SELECT get_user_barbershop_ids(auth.uid())));

-- 2. saas_metrics_snapshots table
CREATE TABLE public.saas_metrics_snapshots (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  snapshot_date date NOT NULL DEFAULT CURRENT_DATE,
  mrr numeric NOT NULL DEFAULT 0,
  active_tenants integer NOT NULL DEFAULT 0,
  overdue_tenants integer NOT NULL DEFAULT 0,
  blocked_tenants integer NOT NULL DEFAULT 0,
  trial_tenants integer NOT NULL DEFAULT 0,
  churn_count integer NOT NULL DEFAULT 0,
  total_revenue numeric NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(snapshot_date)
);

ALTER TABLE public.saas_metrics_snapshots ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Owner can view metrics snapshots"
  ON public.saas_metrics_snapshots FOR SELECT
  TO authenticated
  USING (has_role(auth.uid(), 'owner'::app_role));

-- 3. is_tenant_active function
CREATE OR REPLACE FUNCTION public.is_tenant_active(_barbershop_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.barbershops
    WHERE id = _barbershop_id
      AND is_active = true
      AND deleted_at IS NULL
      AND status NOT IN ('blocked', 'canceled', 'suspended')
  )
$$;

-- 4. snapshot_saas_metrics function (called by cron)
CREATE OR REPLACE FUNCTION public.snapshot_saas_metrics()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  _mrr numeric;
  _active int;
  _overdue int;
  _blocked int;
  _trial int;
  _churn int;
  _revenue numeric;
BEGIN
  SELECT
    COALESCE(SUM(CASE WHEN b.status = 'active' AND p.price IS NOT NULL THEN p.price ELSE 0 END), 0),
    COUNT(*) FILTER (WHERE b.status = 'active'),
    COUNT(*) FILTER (WHERE b.status = 'past_due'),
    COUNT(*) FILTER (WHERE b.status IN ('blocked', 'canceled')),
    COUNT(*) FILTER (WHERE b.status = 'trial')
  INTO _mrr, _active, _overdue, _blocked, _trial
  FROM public.barbershops b
  LEFT JOIN public.plans p ON b.plan_id = p.id
  WHERE b.deleted_at IS NULL;

  -- Churn: tenants that became blocked/canceled in last 30 days
  SELECT COUNT(*) INTO _churn
  FROM public.tenant_plan_history
  WHERE new_status IN ('blocked', 'canceled')
    AND created_at > now() - interval '30 days';

  -- Total revenue from owner_payments
  SELECT COALESCE(SUM(amount), 0) INTO _revenue
  FROM public.owner_payments
  WHERE status = 'paid';

  INSERT INTO public.saas_metrics_snapshots (snapshot_date, mrr, active_tenants, overdue_tenants, blocked_tenants, trial_tenants, churn_count, total_revenue)
  VALUES (CURRENT_DATE, _mrr, _active, _overdue, _blocked, _trial, _churn, _revenue)
  ON CONFLICT (snapshot_date) DO UPDATE SET
    mrr = EXCLUDED.mrr,
    active_tenants = EXCLUDED.active_tenants,
    overdue_tenants = EXCLUDED.overdue_tenants,
    blocked_tenants = EXCLUDED.blocked_tenants,
    trial_tenants = EXCLUDED.trial_tenants,
    churn_count = EXCLUDED.churn_count,
    total_revenue = EXCLUDED.total_revenue;
END;
$$;

-- Index for performance
CREATE INDEX IF NOT EXISTS idx_billing_subscriptions_status ON public.billing_subscriptions(status);
CREATE INDEX IF NOT EXISTS idx_saas_metrics_date ON public.saas_metrics_snapshots(snapshot_date);
