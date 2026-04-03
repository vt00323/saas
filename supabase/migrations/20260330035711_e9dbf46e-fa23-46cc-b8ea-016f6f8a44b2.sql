
-- 1. RPC: get_public_billing_config (for BillingOverlay - tenants can call)
CREATE OR REPLACE FUNCTION public.get_public_billing_config()
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _pix text;
  _name text;
  _bank text;
BEGIN
  SELECT value::text INTO _pix FROM owner_settings WHERE key = 'pix_key_master';
  SELECT value::text INTO _name FROM owner_settings WHERE key = 'pix_receiver_name';
  SELECT value::text INTO _bank FROM owner_settings WHERE key = 'pix_bank';

  -- Strip surrounding quotes from JSONB text values
  _pix := trim(both '"' from coalesce(_pix, ''));
  _name := trim(both '"' from coalesce(_name, ''));
  _bank := trim(both '"' from coalesce(_bank, ''));

  RETURN jsonb_build_object(
    'pix_key', nullif(_pix, ''),
    'receiver_name', nullif(_name, ''),
    'bank', nullif(_bank, '')
  );
END;
$$;

-- 2. RPC: process_billing_cycle (enhanced version with invoice generation)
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
BEGIN
  -- Get global config
  SELECT coalesce((SELECT value::text::int FROM owner_settings WHERE key = 'grace_period_days'), 5) INTO _grace_days;
  SELECT coalesce((SELECT value::text::boolean FROM owner_settings WHERE key = 'retry_enabled'), true) INTO _retry_enabled;

  -- Process each active/past_due subscription where billing is due
  FOR _sub IN
    SELECT bs.*, b.name as tenant_name, b.status as tenant_status
    FROM billing_subscriptions bs
    JOIN barbershops b ON b.id = bs.barbershop_id
    WHERE bs.status IN ('active', 'past_due', 'overdue')
      AND bs.next_billing_at IS NOT NULL
      AND bs.next_billing_at <= now()
      AND b.deleted_at IS NULL
  LOOP
    -- Generate invoice
    INSERT INTO billing_invoices (
      barbershop_id, subscription_id, amount, currency, status, 
      due_date, attempt_number, idempotency_key
    ) VALUES (
      _sub.barbershop_id, _sub.id, _sub.amount, _sub.currency, 'pending',
      current_date, _sub.retry_count + 1,
      _sub.barbershop_id || '_' || to_char(now(), 'YYYY-MM') || '_' || (_sub.retry_count + 1)
    ) ON CONFLICT DO NOTHING;
    
    _invoice_count := _invoice_count + 1;

    -- Mark as past_due if not already
    IF _sub.status = 'active' THEN
      UPDATE billing_subscriptions 
      SET status = 'past_due', updated_at = now()
      WHERE barbershop_id = _sub.barbershop_id;
      
      UPDATE barbershops SET status = 'past_due' WHERE id = _sub.barbershop_id AND status = 'active';
      _overdue_count := _overdue_count + 1;
    END IF;

    -- Check if should block (exceeded retries or grace period)
    IF _sub.retry_count >= _sub.max_retries THEN
      UPDATE billing_subscriptions 
      SET status = 'unpaid', updated_at = now()
      WHERE barbershop_id = _sub.barbershop_id;
      
      UPDATE barbershops SET status = 'blocked' WHERE id = _sub.barbershop_id;
      _blocked_count := _blocked_count + 1;

      INSERT INTO owner_logs (barbershop_id, event_type, description, severity, actor, metadata)
      VALUES (_sub.barbershop_id, 'tenant_blocked', 
        'Tenant "' || _sub.tenant_name || '" bloqueado - max retries excedido',
        'critical', 'system', jsonb_build_object('retry_count', _sub.retry_count));
    ELSIF _retry_enabled THEN
      -- Schedule next retry with backoff
      UPDATE billing_subscriptions 
      SET retry_count = retry_count + 1,
          last_payment_attempt_at = now(),
          next_retry_at = now() + (power(2, least(retry_count, 3)) || ' days')::interval,
          updated_at = now()
      WHERE barbershop_id = _sub.barbershop_id;
    END IF;
  END LOOP;

  RETURN jsonb_build_object(
    'invoices_generated', _invoice_count,
    'overdue', _overdue_count,
    'blocked', _blocked_count
  );
END;
$$;
