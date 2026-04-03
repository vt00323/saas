
-- 1. Function to expire trials and transition to billing
CREATE OR REPLACE FUNCTION public.expire_trials()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  _expired_count int := 0;
  _shop record;
BEGIN
  FOR _shop IN
    SELECT id, name, trial_ends_at, status
    FROM barbershops
    WHERE status = 'trial'
      AND trial_ends_at IS NOT NULL
      AND trial_ends_at <= now()
      AND deleted_at IS NULL
      AND is_active = true
  LOOP
    -- Check if subscription exists and is paid
    IF EXISTS (
      SELECT 1 FROM billing_subscriptions
      WHERE barbershop_id = _shop.id AND status = 'active' AND paid_at IS NOT NULL
    ) THEN
      -- Has active paid subscription, transition to active
      UPDATE barbershops SET status = 'active' WHERE id = _shop.id;
    ELSE
      -- No payment, mark as past_due
      UPDATE barbershops SET status = 'past_due' WHERE id = _shop.id;
      
      -- Log
      INSERT INTO owner_logs (barbershop_id, event_type, description, severity, actor, metadata)
      VALUES (_shop.id, 'trial_expired', 'Trial expirado para ' || _shop.name, 'warning', 'system',
        jsonb_build_object('trial_ends_at', _shop.trial_ends_at));
      
      -- Plan history
      INSERT INTO tenant_plan_history (barbershop_id, old_status, new_status, reason)
      VALUES (_shop.id, 'trial', 'past_due', 'Trial expired without payment');
    END IF;
    
    _expired_count := _expired_count + 1;
  END LOOP;
  
  RETURN jsonb_build_object('expired_count', _expired_count);
END;
$$;

-- 2. Update check_tenant_not_blocked to also validate trial expiration
CREATE OR REPLACE FUNCTION public.check_tenant_not_blocked()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  _shop record;
BEGIN
  SELECT status, trial_ends_at INTO _shop
  FROM public.barbershops
  WHERE id = NEW.barbershop_id;

  IF _shop IS NULL THEN
    RAISE EXCEPTION 'Barbearia não encontrada.';
  END IF;

  IF _shop.status IN ('blocked', 'canceled') THEN
    RAISE EXCEPTION 'Tenant bloqueado - agendamentos não permitidos';
  END IF;

  -- Check if trial has expired (status is still 'trial' but time passed)
  IF _shop.status = 'trial' AND _shop.trial_ends_at IS NOT NULL AND _shop.trial_ends_at < now() THEN
    -- Auto-expire: update status
    UPDATE public.barbershops SET status = 'past_due' WHERE id = NEW.barbershop_id;
    RAISE EXCEPTION 'Período de teste expirado. Regularize sua assinatura.';
  END IF;

  RETURN NEW;
END;
$$;
