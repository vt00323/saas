
-- Fix fail_billing_payment - use subquery instead of ORDER BY LIMIT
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
    WHERE barbershop_id = _barbershop_id 
      AND status IN ('pending', 'awaiting_payment')
    ORDER BY created_at DESC
    LIMIT 1;
  END IF;

  IF _target_id IS NOT NULL THEN
    UPDATE billing_invoices 
    SET status = 'failed', error_message = _error
    WHERE id = _target_id;
  END IF;

  INSERT INTO owner_logs (barbershop_id, event_type, description, severity, actor, metadata)
  VALUES (_barbershop_id, 'payment_failed', 
    'Falha no pagamento: ' || _error,
    'warning', 'system',
    jsonb_build_object('invoice_id', _target_id, 'error', _error));
END;
$$;

-- Add indexes that may not have been created
CREATE INDEX IF NOT EXISTS idx_billing_invoices_idempotency 
ON billing_invoices(idempotency_key) WHERE status NOT IN ('failed', 'canceled');

CREATE INDEX IF NOT EXISTS idx_billing_invoices_payment_id 
ON billing_invoices(payment_id) WHERE payment_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_billing_invoices_tenant_status 
ON billing_invoices(barbershop_id, status, created_at DESC);
