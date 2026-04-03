
-- 1. Create billing_attempts table for full audit trail
CREATE TABLE IF NOT EXISTS public.billing_attempts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  invoice_id uuid NOT NULL REFERENCES public.billing_invoices(id) ON DELETE CASCADE,
  barbershop_id uuid NOT NULL REFERENCES public.barbershops(id),
  attempt_number int NOT NULL DEFAULT 1,
  status text NOT NULL DEFAULT 'pending',
  error_message text,
  origin text NOT NULL DEFAULT 'auto',
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.billing_attempts ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Owner can read billing_attempts" ON public.billing_attempts
  FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'owner'::app_role));

CREATE INDEX idx_billing_attempts_invoice ON public.billing_attempts(invoice_id);
CREATE INDEX idx_billing_attempts_tenant ON public.billing_attempts(barbershop_id, created_at DESC);

-- 2. Unique partial index: only 1 active invoice per billing period per tenant
CREATE UNIQUE INDEX IF NOT EXISTS idx_billing_invoices_unique_period
ON public.billing_invoices(barbershop_id, idempotency_key)
WHERE status NOT IN ('failed', 'canceled');

-- 3. Refactor process_billing_cycle with pessimistic locking + atomicity + antifraude
CREATE OR REPLACE FUNCTION public.process_billing_cycle()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _sub record;
  _invoice_count int := 0;
  _overdue_count int := 0;
  _blocked_count int := 0;
  _grace_days int;
  _retry_enabled boolean;
  _idem_key text;
  _invoice_id uuid;
  _tenant_risk text;
BEGIN
  SELECT coalesce((SELECT (value::text)::int FROM owner_settings WHERE key = 'grace_period_days'), 5) INTO _grace_days;
  SELECT coalesce((SELECT (value::text)::boolean FROM owner_settings WHERE key = 'retry_enabled'), true) INTO _retry_enabled;

  FOR _sub IN
    SELECT bs.*, b.name as tenant_name, b.status as tenant_status
    FROM billing_subscriptions bs
    JOIN barbershops b ON b.id = bs.barbershop_id
    WHERE bs.status IN ('active', 'past_due')
      AND bs.next_billing_at IS NOT NULL
      AND bs.next_billing_at <= now()
      AND b.deleted_at IS NULL
    FOR UPDATE OF bs SKIP LOCKED
  LOOP
    _idem_key := _sub.barbershop_id || '_' || to_char(now(), 'YYYY-MM');

    -- Skip if already paid this period
    IF EXISTS (
      SELECT 1 FROM billing_invoices
      WHERE idempotency_key = _idem_key AND status = 'paid'
    ) THEN
      UPDATE billing_subscriptions SET
        current_period_start = now(),
        current_period_end = now() + interval '30 days',
        next_billing_at = now() + interval '30 days',
        retry_count = 0, status = 'active', updated_at = now()
      WHERE barbershop_id = _sub.barbershop_id;
      CONTINUE;
    END IF;

    -- Skip if active non-failed invoice exists for this period
    IF EXISTS (
      SELECT 1 FROM billing_invoices
      WHERE idempotency_key = _idem_key AND status NOT IN ('failed', 'canceled')
    ) THEN
      CONTINUE;
    END IF;

    -- Antifraude: check tenant risk
    SELECT coalesce(level, 'low') INTO _tenant_risk
    FROM tenant_risk_scores WHERE barbershop_id = _sub.barbershop_id;

    -- Create invoice
    INSERT INTO billing_invoices (
      barbershop_id, subscription_id, amount, currency,
      status, idempotency_key, attempt_number, due_date
    ) VALUES (
      _sub.barbershop_id, _sub.id, _sub.amount, coalesce(_sub.currency, 'BRL'),
      CASE WHEN _tenant_risk = 'blocked' THEN 'manual_review' ELSE 'pending' END,
      _idem_key, _sub.retry_count + 1, current_date
    ) RETURNING id INTO _invoice_id;

    -- Log attempt
    INSERT INTO billing_attempts (invoice_id, barbershop_id, attempt_number, status, origin)
    VALUES (_invoice_id, _sub.barbershop_id, _sub.retry_count + 1, 'pending', 'auto');

    -- Update subscription
    UPDATE billing_subscriptions SET
      last_payment_attempt_at = now(),
      idempotency_key = _idem_key,
      updated_at = now()
    WHERE barbershop_id = _sub.barbershop_id;

    -- Enqueue job if not manual review
    IF _tenant_risk IS DISTINCT FROM 'blocked' THEN
      INSERT INTO job_queue (job_type, payload, barbershop_id, priority, max_attempts)
      VALUES ('process_billing_payment', jsonb_build_object(
        'barbershop_id', _sub.barbershop_id, 'invoice_id', _invoice_id,
        'amount', _sub.amount, 'idempotency_key', _idem_key,
        'retry_count', _sub.retry_count, 'tenant_name', _sub.tenant_name
      ), _sub.barbershop_id, 10, 1);
    ELSE
      INSERT INTO owner_logs (barbershop_id, event_type, description, severity, actor, metadata)
      VALUES (_sub.barbershop_id, 'billing_manual_review',
        'Cobrança pausada para revisão manual - tenant com risco alto',
        'warning', 'system', jsonb_build_object('invoice_id', _invoice_id, 'risk_level', _tenant_risk));
    END IF;

    IF _sub.status = 'active' THEN
      UPDATE billing_subscriptions SET status = 'past_due', updated_at = now()
      WHERE barbershop_id = _sub.barbershop_id;
      UPDATE barbershops SET status = 'past_due' WHERE id = _sub.barbershop_id AND status = 'active';
      _overdue_count := _overdue_count + 1;
    END IF;

    _invoice_count := _invoice_count + 1;
  END LOOP;

  -- Block tenants with max retries exceeded (separate loop with locking)
  FOR _sub IN
    SELECT bs.barbershop_id, bs.retry_count, b.name as tenant_name
    FROM billing_subscriptions bs
    JOIN barbershops b ON b.id = bs.barbershop_id
    WHERE bs.status = 'past_due'
      AND bs.retry_count >= bs.max_retries
      AND b.status != 'blocked'
      AND b.deleted_at IS NULL
    FOR UPDATE OF bs SKIP LOCKED
  LOOP
    UPDATE billing_subscriptions SET status = 'unpaid', updated_at = now()
    WHERE barbershop_id = _sub.barbershop_id;
    UPDATE barbershops SET status = 'blocked' WHERE id = _sub.barbershop_id;
    _blocked_count := _blocked_count + 1;

    INSERT INTO owner_logs (barbershop_id, event_type, description, severity, actor, metadata)
    VALUES (_sub.barbershop_id, 'tenant_blocked',
      'Tenant "' || _sub.tenant_name || '" bloqueado - max retries excedido',
      'critical', 'system', jsonb_build_object('retry_count', _sub.retry_count));
  END LOOP;

  RETURN jsonb_build_object('invoices_generated', _invoice_count, 'overdue', _overdue_count, 'blocked', _blocked_count);
END;
$$;

-- 4. Separate retry processor
CREATE OR REPLACE FUNCTION public.process_retry_queue()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _sub record;
  _retried int := 0;
  _idem_key text;
  _invoice_id uuid;
BEGIN
  FOR _sub IN
    SELECT bs.*, b.name as tenant_name
    FROM billing_subscriptions bs
    JOIN barbershops b ON b.id = bs.barbershop_id
    WHERE bs.status = 'past_due'
      AND bs.next_retry_at IS NOT NULL
      AND bs.next_retry_at <= now()
      AND bs.retry_count < bs.max_retries
      AND b.deleted_at IS NULL
    FOR UPDATE OF bs SKIP LOCKED
  LOOP
    _idem_key := 'retry_' || _sub.barbershop_id || '_' || _sub.retry_count || '_' || to_char(now(), 'YYYY-MM-DD');

    -- Skip if retry already exists
    IF EXISTS (
      SELECT 1 FROM billing_invoices
      WHERE idempotency_key = _idem_key AND status NOT IN ('failed', 'canceled')
    ) THEN
      CONTINUE;
    END IF;

    INSERT INTO billing_invoices (
      barbershop_id, subscription_id, amount, currency,
      status, idempotency_key, attempt_number, due_date
    ) VALUES (
      _sub.barbershop_id, _sub.id, _sub.amount, coalesce(_sub.currency, 'BRL'),
      'pending', _idem_key, _sub.retry_count + 1, current_date
    ) RETURNING id INTO _invoice_id;

    INSERT INTO billing_attempts (invoice_id, barbershop_id, attempt_number, status, origin)
    VALUES (_invoice_id, _sub.barbershop_id, _sub.retry_count + 1, 'pending', 'retry');

    -- Backoff: 5m, 30m, 2h, 1d
    UPDATE billing_subscriptions SET
      retry_count = retry_count + 1,
      last_payment_attempt_at = now(),
      next_retry_at = now() + CASE retry_count
        WHEN 0 THEN interval '5 minutes'
        WHEN 1 THEN interval '30 minutes'
        WHEN 2 THEN interval '2 hours'
        ELSE interval '1 day'
      END,
      updated_at = now()
    WHERE barbershop_id = _sub.barbershop_id;

    INSERT INTO job_queue (job_type, payload, barbershop_id, priority, max_attempts)
    VALUES ('process_billing_payment', jsonb_build_object(
      'barbershop_id', _sub.barbershop_id, 'invoice_id', _invoice_id,
      'amount', _sub.amount, 'idempotency_key', _idem_key,
      'retry_count', _sub.retry_count + 1, 'tenant_name', _sub.tenant_name
    ), _sub.barbershop_id, 10, 1);

    _retried := _retried + 1;
  END LOOP;

  RETURN jsonb_build_object('retried', _retried);
END;
$$;

-- 5. Make confirm_billing_payment idempotent
CREATE OR REPLACE FUNCTION public.confirm_billing_payment(
  _barbershop_id uuid,
  _invoice_id uuid DEFAULT NULL,
  _payment_id text DEFAULT NULL
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _now timestamptz := now();
  _target_invoice_id uuid;
BEGIN
  -- Find target invoice
  IF _invoice_id IS NOT NULL THEN
    _target_invoice_id := _invoice_id;
  ELSE
    SELECT id INTO _target_invoice_id FROM billing_invoices
    WHERE barbershop_id = _barbershop_id AND status IN ('pending', 'awaiting_payment', 'overdue')
    ORDER BY created_at DESC LIMIT 1;
  END IF;

  -- IDEMPOTENCY: skip if already paid
  IF _target_invoice_id IS NOT NULL THEN
    IF EXISTS (SELECT 1 FROM billing_invoices WHERE id = _target_invoice_id AND status = 'paid') THEN
      RETURN;
    END IF;

    UPDATE billing_invoices SET
      status = 'paid', paid_at = _now, payment_id = _payment_id
    WHERE id = _target_invoice_id AND status != 'paid';
  END IF;

  -- Log attempt
  IF _target_invoice_id IS NOT NULL THEN
    INSERT INTO billing_attempts (invoice_id, barbershop_id, attempt_number, status, origin)
    VALUES (_target_invoice_id, _barbershop_id, 0, 'paid',
      CASE WHEN _payment_id LIKE 'manual_%' THEN 'manual' ELSE 'webhook' END);
  END IF;

  -- Update subscription
  UPDATE billing_subscriptions SET
    status = 'active', retry_count = 0, next_retry_at = NULL,
    paid_at = _now, current_period_start = _now,
    current_period_end = _now + interval '30 days',
    next_billing_at = _now + interval '30 days',
    updated_at = _now
  WHERE barbershop_id = _barbershop_id;

  -- Reactivate tenant
  UPDATE barbershops SET
    status = 'active', billing_due_date = (_now + interval '30 days')::date
  WHERE id = _barbershop_id AND status IN ('blocked', 'past_due');

  -- Log
  INSERT INTO owner_logs (barbershop_id, event_type, description, severity, actor, metadata)
  VALUES (_barbershop_id, 'payment_confirmed', 'Pagamento confirmado e tenant reativado', 'info', 'system',
    jsonb_build_object('invoice_id', _target_invoice_id, 'payment_id', _payment_id));

  INSERT INTO job_queue (job_type, payload, barbershop_id, priority)
  VALUES ('billing_notification', jsonb_build_object(
    'barbershop_id', _barbershop_id, 'event', 'payment_confirmed',
    'message', 'Pagamento confirmado! Seu sistema foi liberado.'
  ), _barbershop_id, 5);
END;
$$;

-- 6. Idempotent fail_billing_payment with attempt logging
CREATE OR REPLACE FUNCTION public.fail_billing_payment(
  _barbershop_id uuid,
  _invoice_id uuid DEFAULT NULL,
  _error text DEFAULT 'Payment failed'
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _target_id uuid;
BEGIN
  IF _invoice_id IS NOT NULL THEN
    _target_id := _invoice_id;
  ELSE
    SELECT id INTO _target_id FROM billing_invoices
    WHERE barbershop_id = _barbershop_id AND status IN ('pending', 'awaiting_payment')
    ORDER BY created_at DESC LIMIT 1;
  END IF;

  IF _target_id IS NOT NULL THEN
    -- Skip if already resolved
    IF EXISTS (SELECT 1 FROM billing_invoices WHERE id = _target_id AND status IN ('paid', 'failed')) THEN
      RETURN;
    END IF;

    UPDATE billing_invoices SET status = 'failed', error_message = _error WHERE id = _target_id;

    INSERT INTO billing_attempts (invoice_id, barbershop_id, attempt_number, status, error_message, origin)
    VALUES (_target_id, _barbershop_id, 0, 'failed', _error, 'auto');
  END IF;

  INSERT INTO owner_logs (barbershop_id, event_type, description, severity, actor, metadata)
  VALUES (_barbershop_id, 'payment_failed', 'Falha no pagamento: ' || _error, 'warning', 'system',
    jsonb_build_object('invoice_id', _target_id, 'error', _error));
END;
$$;
