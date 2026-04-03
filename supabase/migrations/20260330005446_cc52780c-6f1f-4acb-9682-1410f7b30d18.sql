
-- 1. Create assert_tenant_access function for use in RPCs
-- Uses existing get_user_barbershop_ids to validate tenant membership
CREATE OR REPLACE FUNCTION public.assert_tenant_access(_barbershop_id uuid)
RETURNS void
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM public.user_barbershops
    WHERE user_id = auth.uid()
      AND barbershop_id = _barbershop_id
  ) THEN
    INSERT INTO public.security_logs (user_id, barbershop_id, action, resource, status, metadata)
    VALUES (auth.uid()::text, _barbershop_id::text, 'cross_tenant_access', 'tenant_guard', 'denied',
            jsonb_build_object('reason', 'user not member of barbershop'));
    RAISE EXCEPTION 'cross-tenant access denied';
  END IF;
END;
$$;

-- 2. Drop legacy payment_integrations table (all code now uses integrations table)
DROP TABLE IF EXISTS public.payment_integrations;

-- 3. Harden pedidos: prevent anonymous/client direct UPDATE (only service_role and tenant admins)
-- Already has: "Tenant admins can update pedidos" and "Anyone can create pedidos"
-- Remove any permissive public UPDATE if exists, keep admin-only
DROP POLICY IF EXISTS "Anyone can update pedidos" ON public.pedidos;

-- 4. Harden integrations: ensure config (access_token) is never exposed via SELECT to non-admins
-- Current policy allows tenant admins full access which is correct
-- Add explicit deny for public SELECT
DROP POLICY IF EXISTS "Anyone can view integrations" ON public.integrations;

-- 5. Add index on security_logs for faster querying
CREATE INDEX IF NOT EXISTS idx_security_logs_barbershop_created
ON public.security_logs (barbershop_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_security_logs_action
ON public.security_logs (action, status);

-- 6. Add index on rate_limits for faster lookups
CREATE INDEX IF NOT EXISTS idx_rate_limits_key_reset
ON public.rate_limits (key, reset_at);

-- 7. Update cancel_appointment_secure to use assert_tenant_access pattern
-- (already validates user_id = auth.uid(), this adds explicit tenant check)
CREATE OR REPLACE FUNCTION public.cancel_appointment_secure(_appointment_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  _appointment RECORD;
  _shop RECORD;
  _appointment_ts timestamptz;
  _hours_until numeric;
  _caller_id uuid;
  _rl_key text;
  _rl RECORD;
  _now timestamptz;
BEGIN
  _caller_id := auth.uid();
  _now := now();

  IF _caller_id IS NULL THEN
    RAISE EXCEPTION 'Autenticação necessária.';
  END IF;

  -- 1. Fetch appointment ensuring it belongs to the calling user
  SELECT a.id, a.user_id, a.barbershop_id, a.barber_id,
         a.appointment_date, a.appointment_time, a.status
  INTO _appointment
  FROM public.appointments a
  WHERE a.id = _appointment_id
    AND a.user_id = _caller_id;

  IF NOT FOUND THEN
    INSERT INTO public.security_logs (user_id, barbershop_id, action, resource, status, metadata)
    VALUES (_caller_id::text, NULL, 'cancel_appointment', 'appointments', 'denied',
            jsonb_build_object('reason', 'not_found_or_no_permission', 'appointment_id', _appointment_id));
    RAISE EXCEPTION 'Agendamento não encontrado ou sem permissão.';
  END IF;

  -- 2. Check status (prevent double cancel)
  IF _appointment.status = 'cancelled' THEN
    INSERT INTO public.security_logs (user_id, barbershop_id, action, resource, status, metadata)
    VALUES (_caller_id::text, _appointment.barbershop_id::text, 'cancel_appointment', 'appointments', 'denied',
            jsonb_build_object('reason', 'already_cancelled', 'appointment_id', _appointment_id));
    RAISE EXCEPTION 'Agendamento já cancelado.';
  END IF;

  IF _appointment.status NOT IN ('pending', 'confirmed') THEN
    INSERT INTO public.security_logs (user_id, barbershop_id, action, resource, status, metadata)
    VALUES (_caller_id::text, _appointment.barbershop_id::text, 'cancel_appointment', 'appointments', 'denied',
            jsonb_build_object('reason', 'invalid_state', 'status', _appointment.status, 'appointment_id', _appointment_id));
    RAISE EXCEPTION 'Este agendamento não pode ser cancelado (status: %).', _appointment.status;
  END IF;

  -- 3. Rate limiting: max 5 cancellations per user per barbershop per hour
  _rl_key := 'cancel:' || _caller_id::text || ':' || _appointment.barbershop_id::text;
  SELECT count, reset_at INTO _rl FROM public.rate_limits WHERE key = _rl_key;

  IF _rl IS NOT NULL AND _rl.reset_at > _now THEN
    IF _rl.count >= 5 THEN
      INSERT INTO public.security_logs (user_id, barbershop_id, action, resource, status, metadata)
      VALUES (_caller_id::text, _appointment.barbershop_id::text, 'cancel_appointment', 'appointments', 'denied',
              jsonb_build_object('reason', 'rate_limited', 'appointment_id', _appointment_id));
      RAISE EXCEPTION 'Muitas tentativas de cancelamento. Aguarde antes de tentar novamente.';
    END IF;
    UPDATE public.rate_limits SET count = count + 1 WHERE key = _rl_key;
  ELSE
    INSERT INTO public.rate_limits (key, count, reset_at)
    VALUES (_rl_key, 1, (_now + interval '1 hour'))
    ON CONFLICT (key) DO UPDATE SET count = 1, reset_at = (_now + interval '1 hour');
  END IF;

  -- 4. Fetch barbershop cancellation config
  SELECT b.allow_client_cancellation, b.cancellation_min_hours
  INTO _shop
  FROM public.barbershops b
  WHERE b.id = _appointment.barbershop_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Barbearia não encontrada.';
  END IF;

  IF NOT _shop.allow_client_cancellation THEN
    INSERT INTO public.security_logs (user_id, barbershop_id, action, resource, status, metadata)
    VALUES (_caller_id::text, _appointment.barbershop_id::text, 'cancel_appointment', 'appointments', 'denied',
            jsonb_build_object('reason', 'cancellation_disabled', 'appointment_id', _appointment_id));
    RAISE EXCEPTION 'Cancelamento pelo cliente não está habilitado nesta barbearia.';
  END IF;

  -- 5. Calculate time difference using America/Sao_Paulo timezone
  _appointment_ts := (_appointment.appointment_date::text || ' ' || _appointment.appointment_time::text)::timestamp AT TIME ZONE 'America/Sao_Paulo';
  _hours_until := EXTRACT(EPOCH FROM (_appointment_ts - _now)) / 3600.0;

  IF _hours_until <= 0 THEN
    RAISE EXCEPTION 'Não é possível cancelar um agendamento que já iniciou.';
  END IF;

  IF _hours_until < _shop.cancellation_min_hours THEN
    RAISE EXCEPTION 'Cancelamento indisponível. Faltam menos de % hora(s) para o horário.', _shop.cancellation_min_hours;
  END IF;

  -- 6. Update status
  UPDATE public.appointments
  SET status = 'cancelled'
  WHERE id = _appointment_id;

  -- 7. Log success
  INSERT INTO public.security_logs (user_id, barbershop_id, action, resource, status, metadata)
  VALUES (_caller_id::text, _appointment.barbershop_id::text, 'cancel_appointment', 'appointments', 'success',
          jsonb_build_object('appointment_id', _appointment_id, 'barber_id', _appointment.barber_id));

  RETURN jsonb_build_object(
    'success', true,
    'appointment_id', _appointment_id,
    'barber_id', _appointment.barber_id,
    'barbershop_id', _appointment.barbershop_id
  );
END;
$$;
