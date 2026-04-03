
-- 1. Add new columns to billing_subscriptions for recurring billing
ALTER TABLE public.billing_subscriptions
  ADD COLUMN IF NOT EXISTS id uuid DEFAULT gen_random_uuid(),
  ADD COLUMN IF NOT EXISTS currency text NOT NULL DEFAULT 'BRL',
  ADD COLUMN IF NOT EXISTS billing_cycle text NOT NULL DEFAULT 'monthly',
  ADD COLUMN IF NOT EXISTS current_period_start timestamptz,
  ADD COLUMN IF NOT EXISTS current_period_end timestamptz,
  ADD COLUMN IF NOT EXISTS next_billing_at timestamptz,
  ADD COLUMN IF NOT EXISTS next_retry_at timestamptz,
  ADD COLUMN IF NOT EXISTS last_payment_attempt_at timestamptz,
  ADD COLUMN IF NOT EXISTS retry_count integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS max_retries integer NOT NULL DEFAULT 3,
  ADD COLUMN IF NOT EXISTS payment_provider text NOT NULL DEFAULT 'mercado_pago',
  ADD COLUMN IF NOT EXISTS provider_customer_id text,
  ADD COLUMN IF NOT EXISTS provider_subscription_id text,
  ADD COLUMN IF NOT EXISTS idempotency_key text,
  ADD COLUMN IF NOT EXISTS plan_id uuid REFERENCES public.plans(id);

-- 2. Create billing_invoices table for tracking each charge attempt
CREATE TABLE IF NOT EXISTS public.billing_invoices (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  barbershop_id uuid NOT NULL REFERENCES public.barbershops(id) ON DELETE CASCADE,
  subscription_id uuid,
  amount numeric NOT NULL DEFAULT 0,
  currency text NOT NULL DEFAULT 'BRL',
  status text NOT NULL DEFAULT 'pending',
  payment_method text,
  payment_id text,
  idempotency_key text UNIQUE,
  pix_qr_code text,
  pix_qr_code_text text,
  attempt_number integer NOT NULL DEFAULT 1,
  error_message text,
  metadata jsonb DEFAULT '{}',
  due_date date,
  paid_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.billing_invoices ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Owner can manage billing_invoices" ON public.billing_invoices
  FOR ALL TO authenticated
  USING (has_role(auth.uid(), 'owner'::app_role))
  WITH CHECK (has_role(auth.uid(), 'owner'::app_role));

CREATE POLICY "Tenant admin can view own invoices" ON public.billing_invoices
  FOR SELECT TO authenticated
  USING (barbershop_id IN (SELECT get_user_barbershop_ids(auth.uid())));

-- 3. Index for billing cron performance
CREATE INDEX IF NOT EXISTS idx_billing_subs_next_billing ON public.billing_subscriptions (next_billing_at) WHERE status IN ('active', 'past_due');
CREATE INDEX IF NOT EXISTS idx_billing_invoices_barbershop ON public.billing_invoices (barbershop_id, created_at DESC);

-- 4. RPC: process_subscription_billing - core billing engine
CREATE OR REPLACE FUNCTION public.process_subscription_billing()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  _sub RECORD;
  _results jsonb := '{"processed": 0, "billed": 0, "retried": 0, "failed": 0, "errors": []}'::jsonb;
  _now timestamptz := now();
  _idem_key text;
  _invoice_id uuid;
BEGIN
  FOR _sub IN
    SELECT bs.*, b.name as tenant_name, b.status as tenant_status
    FROM public.billing_subscriptions bs
    JOIN public.barbershops b ON b.id = bs.barbershop_id
    WHERE bs.next_billing_at IS NOT NULL
      AND bs.next_billing_at <= _now
      AND bs.status IN ('active', 'past_due')
      AND b.deleted_at IS NULL
  LOOP
    _results := jsonb_set(_results, '{processed}', to_jsonb((_results->>'processed')::int + 1));

    -- Generate idempotency key
    _idem_key := 'bill_' || _sub.barbershop_id || '_' || to_char(_now, 'YYYY-MM');

    -- Check if already billed this period
    IF EXISTS (
      SELECT 1 FROM public.billing_invoices
      WHERE idempotency_key = _idem_key AND status = 'paid'
    ) THEN
      -- Already paid, just advance period
      UPDATE public.billing_subscriptions SET
        current_period_start = _now,
        current_period_end = _now + interval '30 days',
        next_billing_at = _now + interval '30 days',
        retry_count = 0,
        status = 'active',
        updated_at = _now
      WHERE barbershop_id = _sub.barbershop_id;
      CONTINUE;
    END IF;

    -- Create invoice record
    INSERT INTO public.billing_invoices (
      barbershop_id, subscription_id, amount, currency,
      status, idempotency_key, attempt_number, due_date
    ) VALUES (
      _sub.barbershop_id, _sub.id, _sub.amount, COALESCE(_sub.currency, 'BRL'),
      'pending', _idem_key, _sub.retry_count + 1, CURRENT_DATE
    ) RETURNING id INTO _invoice_id;

    -- Update last attempt
    UPDATE public.billing_subscriptions SET
      last_payment_attempt_at = _now,
      idempotency_key = _idem_key,
      updated_at = _now
    WHERE barbershop_id = _sub.barbershop_id;

    -- Enqueue billing job for async processing via edge function
    INSERT INTO public.job_queue (job_type, payload, barbershop_id, priority, max_attempts)
    VALUES (
      'process_billing_payment',
      jsonb_build_object(
        'barbershop_id', _sub.barbershop_id,
        'invoice_id', _invoice_id,
        'amount', _sub.amount,
        'idempotency_key', _idem_key,
        'retry_count', _sub.retry_count,
        'tenant_name', _sub.tenant_name
      ),
      _sub.barbershop_id, 10, 1
    );

    _results := jsonb_set(_results, '{billed}', to_jsonb((_results->>'billed')::int + 1));
  END LOOP;

  -- Process retries
  FOR _sub IN
    SELECT bs.*, b.name as tenant_name
    FROM public.billing_subscriptions bs
    JOIN public.barbershops b ON b.id = bs.barbershop_id
    WHERE bs.status = 'past_due'
      AND bs.next_retry_at IS NOT NULL
      AND bs.next_retry_at <= _now
      AND bs.retry_count < bs.max_retries
      AND b.deleted_at IS NULL
  LOOP
    _idem_key := 'retry_' || _sub.barbershop_id || '_' || _sub.retry_count || '_' || to_char(_now, 'YYYY-MM-DD');

    INSERT INTO public.billing_invoices (
      barbershop_id, subscription_id, amount, currency,
      status, idempotency_key, attempt_number, due_date
    ) VALUES (
      _sub.barbershop_id, _sub.id, _sub.amount, COALESCE(_sub.currency, 'BRL'),
      'pending', _idem_key, _sub.retry_count + 1, CURRENT_DATE
    ) RETURNING id INTO _invoice_id;

    INSERT INTO public.job_queue (job_type, payload, barbershop_id, priority, max_attempts)
    VALUES (
      'process_billing_payment',
      jsonb_build_object(
        'barbershop_id', _sub.barbershop_id,
        'invoice_id', _invoice_id,
        'amount', _sub.amount,
        'idempotency_key', _idem_key,
        'retry_count', _sub.retry_count,
        'tenant_name', _sub.tenant_name
      ),
      _sub.barbershop_id, 10, 1
    );

    _results := jsonb_set(_results, '{retried}', to_jsonb((_results->>'retried')::int + 1));
  END LOOP;

  -- Mark as unpaid if max retries exceeded
  UPDATE public.billing_subscriptions SET
    status = 'unpaid',
    updated_at = _now
  WHERE status = 'past_due'
    AND retry_count >= max_retries
    AND next_retry_at IS NOT NULL
    AND next_retry_at <= _now;

  -- Block tenants with unpaid subscriptions
  UPDATE public.barbershops SET status = 'blocked'
  WHERE id IN (
    SELECT barbershop_id FROM public.billing_subscriptions WHERE status = 'unpaid'
  ) AND status != 'blocked' AND deleted_at IS NULL;

  -- Log blocked tenants
  INSERT INTO public.owner_logs (barbershop_id, event_type, description, severity, actor, metadata)
  SELECT b.id, 'tenant_auto_blocked', 'Tenant bloqueado por inadimplência automática', 'critical', 'system',
    jsonb_build_object('retry_count', bs.retry_count)
  FROM public.barbershops b
  JOIN public.billing_subscriptions bs ON bs.barbershop_id = b.id
  WHERE bs.status = 'unpaid' AND b.status = 'blocked'
    AND NOT EXISTS (
      SELECT 1 FROM public.owner_logs
      WHERE barbershop_id = b.id AND event_type = 'tenant_auto_blocked'
        AND created_at > _now - interval '1 day'
    );

  RETURN _results;
END;
$$;

-- 5. RPC to handle successful payment and auto-reactivation
CREATE OR REPLACE FUNCTION public.confirm_billing_payment(
  _barbershop_id uuid,
  _invoice_id uuid DEFAULT NULL,
  _payment_id text DEFAULT NULL
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  _now timestamptz := now();
BEGIN
  -- Update invoice
  IF _invoice_id IS NOT NULL THEN
    UPDATE public.billing_invoices SET
      status = 'paid',
      paid_at = _now,
      payment_id = _payment_id
    WHERE id = _invoice_id;
  END IF;

  -- Update subscription
  UPDATE public.billing_subscriptions SET
    status = 'active',
    retry_count = 0,
    next_retry_at = NULL,
    paid_at = _now,
    current_period_start = _now,
    current_period_end = _now + interval '30 days',
    next_billing_at = _now + interval '30 days',
    updated_at = _now
  WHERE barbershop_id = _barbershop_id;

  -- Reactivate tenant
  UPDATE public.barbershops SET
    status = 'active',
    billing_due_date = (_now + interval '30 days')::date
  WHERE id = _barbershop_id
    AND status IN ('blocked', 'past_due');

  -- Log
  INSERT INTO public.owner_logs (barbershop_id, event_type, description, severity, actor, metadata)
  VALUES (_barbershop_id, 'payment_confirmed', 'Pagamento confirmado e tenant reativado automaticamente', 'info', 'system',
    jsonb_build_object('invoice_id', _invoice_id, 'payment_id', _payment_id));

  -- Enqueue notification
  INSERT INTO public.job_queue (job_type, payload, barbershop_id, priority)
  VALUES ('billing_notification', jsonb_build_object(
    'barbershop_id', _barbershop_id,
    'event', 'payment_confirmed',
    'message', 'Pagamento confirmado! Seu sistema foi liberado.'
  ), _barbershop_id, 5);
END;
$$;

-- 6. RPC to handle failed payment with retry backoff
CREATE OR REPLACE FUNCTION public.fail_billing_payment(
  _barbershop_id uuid,
  _invoice_id uuid DEFAULT NULL,
  _error text DEFAULT 'payment_failed'
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  _now timestamptz := now();
  _current_retry int;
  _max int;
  _next_retry timestamptz;
  _notification_event text;
  _notification_msg text;
BEGIN
  -- Update invoice
  IF _invoice_id IS NOT NULL THEN
    UPDATE public.billing_invoices SET
      status = 'failed',
      error_message = _error
    WHERE id = _invoice_id;
  END IF;

  -- Get current retry info
  SELECT retry_count, max_retries INTO _current_retry, _max
  FROM public.billing_subscriptions WHERE barbershop_id = _barbershop_id;

  _current_retry := COALESCE(_current_retry, 0) + 1;

  -- Calculate next retry with backoff: 1d, 3d, 7d
  IF _current_retry < COALESCE(_max, 3) THEN
    _next_retry := _now + (
      CASE _current_retry
        WHEN 1 THEN interval '1 day'
        WHEN 2 THEN interval '3 days'
        ELSE interval '7 days'
      END
    );
    _notification_event := 'payment_failed';
    _notification_msg := 'Seu pagamento falhou. Tentaremos novamente automaticamente.';

    UPDATE public.billing_subscriptions SET
      status = 'past_due',
      retry_count = _current_retry,
      next_retry_at = _next_retry,
      updated_at = _now
    WHERE barbershop_id = _barbershop_id;

    UPDATE public.barbershops SET status = 'past_due'
    WHERE id = _barbershop_id AND status = 'active';
  ELSE
    _notification_event := 'subscription_suspended';
    _notification_msg := 'Sua assinatura foi suspensa por inadimplência. Regularize o pagamento para voltar a usar o sistema.';

    UPDATE public.billing_subscriptions SET
      status = 'unpaid',
      retry_count = _current_retry,
      next_retry_at = NULL,
      updated_at = _now
    WHERE barbershop_id = _barbershop_id;

    UPDATE public.barbershops SET status = 'blocked'
    WHERE id = _barbershop_id;
  END IF;

  -- Log
  INSERT INTO public.owner_logs (barbershop_id, event_type, description, severity, actor, metadata)
  VALUES (_barbershop_id, 'payment_failed', 'Tentativa de cobrança falhou: ' || _error,
    CASE WHEN _current_retry >= COALESCE(_max, 3) THEN 'critical' ELSE 'warning' END,
    'system', jsonb_build_object('retry_count', _current_retry, 'error', _error));

  -- Enqueue notification
  INSERT INTO public.job_queue (job_type, payload, barbershop_id, priority)
  VALUES ('billing_notification', jsonb_build_object(
    'barbershop_id', _barbershop_id,
    'event', _notification_event,
    'message', _notification_msg
  ), _barbershop_id, 8);
END;
$$;

-- 7. Update snapshot to include more metrics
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
    COALESCE(SUM(CASE WHEN bs.status = 'active' THEN bs.amount ELSE 0 END), 0),
    COUNT(*) FILTER (WHERE b.status = 'active'),
    COUNT(*) FILTER (WHERE b.status = 'past_due'),
    COUNT(*) FILTER (WHERE b.status IN ('blocked', 'canceled')),
    COUNT(*) FILTER (WHERE b.status = 'trial')
  INTO _mrr, _active, _overdue, _blocked, _trial
  FROM public.barbershops b
  LEFT JOIN public.billing_subscriptions bs ON bs.barbershop_id = b.id
  WHERE b.deleted_at IS NULL;

  SELECT COUNT(*) INTO _churn
  FROM public.tenant_plan_history
  WHERE new_status IN ('blocked', 'canceled')
    AND created_at > now() - interval '30 days';

  SELECT COALESCE(SUM(amount), 0) INTO _revenue
  FROM public.billing_invoices WHERE status = 'paid';

  INSERT INTO public.saas_metrics_snapshots (snapshot_date, mrr, active_tenants, overdue_tenants, blocked_tenants, trial_tenants, churn_count, total_revenue)
  VALUES (CURRENT_DATE, _mrr, _active, _overdue, _blocked, _trial, _churn, _revenue)
  ON CONFLICT (snapshot_date) DO UPDATE SET
    mrr = EXCLUDED.mrr, active_tenants = EXCLUDED.active_tenants,
    overdue_tenants = EXCLUDED.overdue_tenants, blocked_tenants = EXCLUDED.blocked_tenants,
    trial_tenants = EXCLUDED.trial_tenants, churn_count = EXCLUDED.churn_count,
    total_revenue = EXCLUDED.total_revenue;
END;
$$;
