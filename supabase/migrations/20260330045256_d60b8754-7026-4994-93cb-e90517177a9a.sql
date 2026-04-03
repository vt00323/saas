-- 1. Create billing_payment_methods table
CREATE TABLE IF NOT EXISTS public.billing_payment_methods (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  barbershop_id uuid NOT NULL REFERENCES barbershops(id) ON DELETE CASCADE,
  type text NOT NULL DEFAULT 'pix' CHECK (type IN ('pix', 'card_mercadopago')),
  provider text NOT NULL DEFAULT 'mercado_pago',
  external_id text,
  card_last_four text,
  card_brand text,
  is_default boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.billing_payment_methods ENABLE ROW LEVEL SECURITY;

CREATE UNIQUE INDEX idx_billing_pm_default ON billing_payment_methods (barbershop_id) WHERE is_default = true;
CREATE INDEX idx_billing_pm_tenant ON billing_payment_methods (barbershop_id);

CREATE POLICY "Owner can manage billing_payment_methods" ON billing_payment_methods
  FOR ALL TO authenticated USING (has_role(auth.uid(), 'owner')) WITH CHECK (has_role(auth.uid(), 'owner'));

CREATE POLICY "Tenant admin can view own payment methods" ON billing_payment_methods
  FOR SELECT TO authenticated USING (barbershop_id IN (SELECT get_user_barbershop_ids(auth.uid())));

-- 2. Add payment_method to billing_invoices if not exists
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'billing_invoices' AND column_name = 'payment_method') THEN
    ALTER TABLE billing_invoices ADD COLUMN payment_method text DEFAULT 'pix';
  END IF;
END $$;

-- 3. Update process_billing_cycle to support hybrid payment methods
CREATE OR REPLACE FUNCTION public.process_billing_cycle()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _sub record;
  _invoice_count int := 0;
  _expired_count int := 0;
  _blocked_count int := 0;
  _idem_key text;
  _invoice_id uuid;
  _tenant_risk text;
  _payment_method text;
BEGIN
  -- STEP 0: Expire stuck invoices (pending > 48h)
  UPDATE billing_invoices SET status = 'failed', error_message = 'Auto-expired after 48h'
  WHERE status IN ('pending', 'awaiting_payment')
    AND created_at < now() - interval '48 hours';
  GET DIAGNOSTICS _expired_count = ROW_COUNT;

  -- STEP 1: Generate new invoices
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

    IF EXISTS (
      SELECT 1 FROM billing_invoices
      WHERE idempotency_key = _idem_key AND status NOT IN ('failed', 'canceled')
    ) THEN
      CONTINUE;
    END IF;

    SELECT coalesce(level, 'low') INTO _tenant_risk
    FROM tenant_risk_scores WHERE barbershop_id = _sub.barbershop_id;

    -- Determine payment method: card if default card exists, else pix
    SELECT CASE WHEN EXISTS (
      SELECT 1 FROM billing_payment_methods
      WHERE barbershop_id = _sub.barbershop_id AND type = 'card_mercadopago' AND is_default = true
    ) THEN 'card_mercadopago' ELSE 'pix' END INTO _payment_method;

    INSERT INTO billing_invoices (
      barbershop_id, subscription_id, amount, currency,
      status, idempotency_key, attempt_number, due_date, payment_method
    ) VALUES (
      _sub.barbershop_id, _sub.id, _sub.amount, coalesce(_sub.currency, 'BRL'),
      CASE WHEN _tenant_risk IN ('high', 'blocked') THEN 'manual_review' ELSE 'pending' END,
      _idem_key, _sub.retry_count + 1, current_date, _payment_method
    ) RETURNING id INTO _invoice_id;

    INSERT INTO billing_attempts (invoice_id, barbershop_id, attempt_number, status, origin)
    VALUES (_invoice_id, _sub.barbershop_id, _sub.retry_count + 1, 'pending',
      CASE WHEN _payment_method = 'card_mercadopago' THEN 'auto_card' ELSE 'pix' END);

    UPDATE billing_subscriptions SET
      last_payment_attempt_at = now(), idempotency_key = _idem_key, updated_at = now()
    WHERE barbershop_id = _sub.barbershop_id;

    _invoice_count := _invoice_count + 1;
  END LOOP;

  -- STEP 2: Block tenants exceeding max retries
  UPDATE barbershops SET status = 'blocked'
  WHERE id IN (
    SELECT barbershop_id FROM billing_subscriptions
    WHERE status = 'past_due' AND retry_count >= max_retries
  ) AND status NOT IN ('blocked', 'canceled') AND deleted_at IS NULL;
  GET DIAGNOSTICS _blocked_count = ROW_COUNT;

  UPDATE billing_subscriptions SET status = 'unpaid', updated_at = now()
  WHERE status = 'past_due' AND retry_count >= max_retries;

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

-- 4. RPC to manage payment methods (owner only)
CREATE OR REPLACE FUNCTION public.save_billing_payment_method(
  _barbershop_id uuid,
  _type text,
  _external_id text DEFAULT NULL,
  _card_last_four text DEFAULT NULL,
  _card_brand text DEFAULT NULL
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _pm_id uuid;
BEGIN
  IF NOT is_owner(auth.uid()) THEN
    RAISE EXCEPTION 'Forbidden';
  END IF;

  UPDATE billing_payment_methods SET is_default = false
  WHERE barbershop_id = _barbershop_id AND is_default = true;

  INSERT INTO billing_payment_methods (barbershop_id, type, provider, external_id, card_last_four, card_brand, is_default)
  VALUES (_barbershop_id, _type, 'mercado_pago', _external_id, _card_last_four, _card_brand, true)
  RETURNING id INTO _pm_id;

  INSERT INTO owner_logs (event_type, description, severity, actor, barbershop_id, metadata)
  VALUES ('payment_method_saved', 'Método de pagamento salvo: ' || _type, 'info', 'owner', _barbershop_id,
    jsonb_build_object('type', _type, 'card_last_four', _card_last_four));

  RETURN _pm_id;
END;
$$;

-- 5. Fallback function: card fails -> switch to PIX
CREATE OR REPLACE FUNCTION public.billing_fallback_to_pix(_invoice_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  UPDATE billing_invoices SET payment_method = 'pix', error_message = coalesce(error_message, '') || ' [fallback to pix]'
  WHERE id = _invoice_id AND status NOT IN ('paid', 'canceled');

  INSERT INTO billing_attempts (invoice_id, barbershop_id, attempt_number, status, origin, error_message)
  SELECT _invoice_id, barbershop_id, attempt_number, 'fallback', 'pix', 'Card failed, fallback to PIX'
  FROM billing_invoices WHERE id = _invoice_id;
END;
$$;