
-- =====================================================
-- BILLING HARDENING: Fix all critical issues
-- =====================================================

-- 1. Add hard cap constraint on max_retries (prevent infinite loops)
ALTER TABLE public.billing_subscriptions 
  ADD CONSTRAINT billing_subscriptions_max_retries_cap 
  CHECK (max_retries <= 10);

-- 2. Add invoice expiration: auto-expire pending invoices older than 48h
-- This will be handled by the billing cycle function

-- 3. Fix confirm_billing_payment to validate caller (owner or system)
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
  _target_id uuid;
  _caller uuid;
  _is_owner boolean;
BEGIN
  -- Validate caller: must be owner or service_role (system)
  _caller := auth.uid();
  IF _caller IS NOT NULL THEN
    SELECT public.is_owner(_caller) INTO _is_owner;
    IF NOT _is_owner THEN
      RAISE EXCEPTION 'Access denied: only owner can confirm billing payments';
    END IF;
  END IF;
  -- If _caller is NULL, it's service_role (system) — allowed

  -- Find target invoice
  IF _invoice_id IS NOT NULL THEN
    _target_id := _invoice_id;
  ELSE
    SELECT id INTO _target_id FROM billing_invoices
    WHERE barbershop_id = _barbershop_id 
      AND status IN ('pending', 'awaiting_payment', 'overdue')
    ORDER BY created_at DESC LIMIT 1;
  END IF;

  IF _target_id IS NULL THEN
    RAISE EXCEPTION 'No active invoice found for this tenant';
  END IF;

  -- IDEMPOTENCY: skip if already paid
  IF EXISTS (SELECT 1 FROM billing_invoices WHERE id = _target_id AND status = 'paid') THEN
    RETURN;
  END IF;

  -- Update invoice
  UPDATE billing_invoices SET 
    status = 'paid', 
    paid_at = now(), 
    payment_id = coalesce(_payment_id, payment_id),
    error_message = NULL
  WHERE id = _target_id AND status IN ('pending', 'awaiting_payment', 'overdue', 'failed');

  -- Log attempt
  INSERT INTO billing_attempts (invoice_id, barbershop_id, attempt_number, status, origin)
  VALUES (_target_id, _barbershop_id, 0, 'paid', 
    CASE WHEN _caller IS NOT NULL THEN 'manual' ELSE 'webhook' END);

  -- Reactivate tenant
  UPDATE billing_subscriptions SET
    status = 'active',
    retry_count = 0,
    next_retry_at = NULL,
    paid_at = now(),
    current_period_start = now(),
    current_period_end = now() + interval '30 days',
    next_billing_at = now() + interval '30 days',
    updated_at = now()
  WHERE barbershop_id = _barbershop_id;

  UPDATE barbershops SET 
    status = 'active',
    billing_due_date = (now() + interval '30 days')::date::text
  WHERE id = _barbershop_id AND status IN ('blocked', 'past_due', 'canceled');

  -- Audit log
  INSERT INTO owner_logs (barbershop_id, event_type, description, severity, actor, actor_id, metadata)
  VALUES (_barbershop_id, 'payment_confirmed', 
    'Pagamento confirmado - tenant reativado', 'info',
    CASE WHEN _caller IS NOT NULL THEN 'owner' ELSE 'system' END,
    _caller,
    jsonb_build_object('invoice_id', _target_id, 'payment_id', _payment_id));

  -- Plan history
  INSERT INTO tenant_plan_history (barbershop_id, old_status, new_status, reason, changed_by)
  VALUES (_barbershop_id, 'blocked', 'active', 'Payment confirmed', _caller::text);
END;
$$;

-- 4. Fix fail_billing_payment to also validate caller
CREATE OR REPLACE FUNCTION public.fail_billing_payment(
  _barbershop_id uuid,
  _invoice_id uuid DEFAULT NULL,
  _error text DEFAULT 'Payment failed'
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  _target_id uuid;
  _caller uuid;
  _is_owner boolean;
BEGIN
  _caller := auth.uid();
  IF _caller IS NOT NULL THEN
    SELECT public.is_owner(_caller) INTO _is_owner;
    IF NOT _is_owner THEN
      RAISE EXCEPTION 'Access denied';
    END IF;
  END IF;

  IF _invoice_id IS NOT NULL THEN
    _target_id := _invoice_id;
  ELSE
    SELECT id INTO _target_id FROM billing_invoices
    WHERE barbershop_id = _barbershop_id AND status IN ('pending', 'awaiting_payment')
    ORDER BY created_at DESC LIMIT 1;
  END IF;

  IF _target_id IS NOT NULL THEN
    -- Idempotency: skip if already resolved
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

-- 5. Create owner RPC for billing actions (removes need for direct frontend updates)
CREATE OR REPLACE FUNCTION public.owner_resend_invoice(_invoice_id uuid, _barbershop_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  _caller uuid;
BEGIN
  _caller := auth.uid();
  IF _caller IS NULL OR NOT public.is_owner(_caller) THEN
    RAISE EXCEPTION 'Access denied';
  END IF;

  -- Only resend failed/overdue invoices
  UPDATE billing_invoices SET status = 'pending', error_message = NULL
  WHERE id = _invoice_id AND barbershop_id = _barbershop_id
    AND status IN ('failed', 'overdue');

  -- Reset retry count
  UPDATE billing_subscriptions SET
    retry_count = 0, next_retry_at = NULL, 
    status = 'past_due', updated_at = now()
  WHERE barbershop_id = _barbershop_id;

  INSERT INTO owner_logs (barbershop_id, event_type, description, severity, actor, actor_id)
  VALUES (_barbershop_id, 'invoice_resent', 'Fatura reenviada pelo owner', 'info', 'owner', _caller);
END;
$$;

CREATE OR REPLACE FUNCTION public.owner_force_block(_barbershop_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  _caller uuid;
BEGIN
  _caller := auth.uid();
  IF _caller IS NULL OR NOT public.is_owner(_caller) THEN
    RAISE EXCEPTION 'Access denied';
  END IF;

  UPDATE barbershops SET status = 'blocked' WHERE id = _barbershop_id;
  
  UPDATE billing_subscriptions SET status = 'suspended', updated_at = now()
  WHERE barbershop_id = _barbershop_id;

  INSERT INTO owner_logs (barbershop_id, event_type, description, severity, actor, actor_id)
  VALUES (_barbershop_id, 'tenant_blocked', 'Tenant bloqueado manualmente pelo owner', 'critical', 'owner', _caller);

  INSERT INTO tenant_plan_history (barbershop_id, old_status, new_status, reason, changed_by)
  VALUES (_barbershop_id, 'active', 'blocked', 'Manual block by owner', _caller::text);
END;
$$;

CREATE OR REPLACE FUNCTION public.owner_reactivate_tenant(_barbershop_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  _caller uuid;
  _new_due text;
BEGIN
  _caller := auth.uid();
  IF _caller IS NULL OR NOT public.is_owner(_caller) THEN
    RAISE EXCEPTION 'Access denied';
  END IF;

  _new_due := (now() + interval '30 days')::date::text;

  UPDATE barbershops SET status = 'active', billing_due_date = _new_due
  WHERE id = _barbershop_id;

  UPDATE billing_subscriptions SET
    status = 'active', retry_count = 0, next_retry_at = NULL,
    next_billing_at = now() + interval '30 days',
    current_period_start = now(),
    current_period_end = now() + interval '30 days',
    due_date = _new_due,
    updated_at = now()
  WHERE barbershop_id = _barbershop_id;

  INSERT INTO owner_logs (barbershop_id, event_type, description, severity, actor, actor_id)
  VALUES (_barbershop_id, 'tenant_unblocked', 'Tenant reativado pelo owner', 'info', 'owner', _caller);

  INSERT INTO tenant_plan_history (barbershop_id, old_status, new_status, reason, changed_by)
  VALUES (_barbershop_id, 'blocked', 'active', 'Manual reactivation by owner', _caller::text);
END;
$$;

CREATE OR REPLACE FUNCTION public.owner_save_pix_config(_barbershop_id uuid, _pix_key text, _amount numeric)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  _caller uuid;
  _plan text;
BEGIN
  _caller := auth.uid();
  IF _caller IS NULL OR NOT public.is_owner(_caller) THEN
    RAISE EXCEPTION 'Access denied';
  END IF;

  IF _amount <= 0 THEN
    RAISE EXCEPTION 'Amount must be positive';
  END IF;

  SELECT plan INTO _plan FROM barbershops WHERE id = _barbershop_id;

  INSERT INTO billing_subscriptions (barbershop_id, pix_key, amount, plan_name, status, updated_at)
  VALUES (_barbershop_id, _pix_key, _amount, coalesce(_plan, 'basic'), 'active', now())
  ON CONFLICT (barbershop_id) DO UPDATE SET
    pix_key = EXCLUDED.pix_key, amount = EXCLUDED.amount, updated_at = now();

  INSERT INTO owner_logs (barbershop_id, event_type, description, severity, actor, actor_id, metadata)
  VALUES (_barbershop_id, 'pix_config_updated', 'Config PIX atualizada', 'info', 'owner', _caller,
    jsonb_build_object('amount', _amount));
END;
$$;

-- 6. Fix process_billing_cycle to expire old pending invoices
-- and add hard retry cap
CREATE OR REPLACE FUNCTION public.process_billing_cycle()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  _sub record;
  _invoice_count int := 0;
  _expired_count int := 0;
  _blocked_count int := 0;
  _grace_days int;
  _retry_enabled boolean;
  _idem_key text;
  _invoice_id uuid;
  _tenant_risk text;
BEGIN
  SELECT coalesce((SELECT (value::text)::int FROM owner_settings WHERE key = 'grace_period_days'), 5) INTO _grace_days;
  SELECT coalesce((SELECT (value::text)::boolean FROM owner_settings WHERE key = 'retry_enabled'), true) INTO _retry_enabled;

  -- STEP 0: Expire stuck invoices (pending > 48h)
  UPDATE billing_invoices SET status = 'failed', error_message = 'Auto-expired after 48h'
  WHERE status IN ('pending', 'awaiting_payment') 
    AND created_at < now() - interval '48 hours';
  GET DIAGNOSTICS _expired_count = ROW_COUNT;

  -- STEP 1: Generate new invoices for due subscriptions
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

    -- Check tenant risk
    SELECT coalesce(level, 'low') INTO _tenant_risk
    FROM tenant_risk_scores WHERE barbershop_id = _sub.barbershop_id;

    -- Create invoice
    INSERT INTO billing_invoices (
      barbershop_id, subscription_id, amount, currency,
      status, idempotency_key, attempt_number, due_date
    ) VALUES (
      _sub.barbershop_id, _sub.id, _sub.amount, coalesce(_sub.currency, 'BRL'),
      CASE WHEN _tenant_risk = 'high' OR _tenant_risk = 'blocked' THEN 'manual_review' ELSE 'pending' END,
      _idem_key, _sub.retry_count + 1, current_date
    ) RETURNING id INTO _invoice_id;

    INSERT INTO billing_attempts (invoice_id, barbershop_id, attempt_number, status, origin)
    VALUES (_invoice_id, _sub.barbershop_id, _sub.retry_count + 1, 'pending', 'auto');

    UPDATE billing_subscriptions SET
      last_payment_attempt_at = now(), idempotency_key = _idem_key, updated_at = now()
    WHERE barbershop_id = _sub.barbershop_id;

    _invoice_count := _invoice_count + 1;
  END LOOP;

  -- STEP 2: Block tenants with unpaid subscriptions (hard cap: retry >= max_retries)
  UPDATE barbershops SET status = 'blocked'
  WHERE id IN (
    SELECT barbershop_id FROM billing_subscriptions 
    WHERE status = 'past_due' AND retry_count >= max_retries
  ) AND status NOT IN ('blocked', 'canceled') AND deleted_at IS NULL;
  GET DIAGNOSTICS _blocked_count = ROW_COUNT;

  -- Update subscription status for blocked tenants
  UPDATE billing_subscriptions SET status = 'unpaid', updated_at = now()
  WHERE status = 'past_due' AND retry_count >= max_retries;

  -- Log blocked tenants
  IF _blocked_count > 0 THEN
    INSERT INTO owner_logs (event_type, description, severity, actor, metadata)
    VALUES ('billing_cycle_blocks', _blocked_count || ' tenant(s) bloqueado(s) por inadimplência', 'critical', 'system',
      jsonb_build_object('blocked_count', _blocked_count));
  END IF;

  RETURN jsonb_build_object(
    'invoices_created', _invoice_count,
    'expired', _expired_count,
    'blocked', _blocked_count
  );
END;
$$;

-- 7. Add index for invoice expiration query
CREATE INDEX IF NOT EXISTS idx_billing_invoices_pending_old 
  ON billing_invoices (status, created_at) 
  WHERE status IN ('pending', 'awaiting_payment');

-- 8. Add index for webhook reconciliation
CREATE INDEX IF NOT EXISTS idx_billing_invoices_payment_lookup
  ON billing_invoices (payment_id, status)
  WHERE payment_id IS NOT NULL;
