
-- Update cancel_appointment_secure with anti-fraud integration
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
  _risk text;
BEGIN
  _caller_id := auth.uid();
  _now := now();

  IF _caller_id IS NULL THEN
    RAISE EXCEPTION 'Autenticação necessária.';
  END IF;

  -- 0. Check user risk level
  SELECT COALESCE(risk_level, 'low') INTO _risk
  FROM public.profiles WHERE user_id = _caller_id;

  IF _risk = 'blocked' THEN
    INSERT INTO public.security_logs (user_id, action, resource, status, metadata)
    VALUES (_caller_id::text, 'cancel_appointment', 'appointments', 'denied',
            jsonb_build_object('reason', 'user_blocked', 'risk_level', _risk));
    RAISE EXCEPTION 'Conta bloqueada por segurança. Entre em contato com o suporte.';
  END IF;

  IF _risk = 'high' THEN
    INSERT INTO public.security_logs (user_id, action, resource, status, metadata)
    VALUES (_caller_id::text, 'cancel_appointment', 'appointments', 'denied',
            jsonb_build_object('reason', 'high_risk_block', 'risk_level', _risk));
    RAISE EXCEPTION 'Cancelamento temporariamente bloqueado por segurança.';
  END IF;

  -- 1. Fetch appointment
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

  -- 2. Status check
  IF _appointment.status = 'cancelled' THEN
    INSERT INTO public.security_logs (user_id, barbershop_id, action, resource, status, metadata)
    VALUES (_caller_id::text, _appointment.barbershop_id::text, 'cancel_appointment', 'appointments', 'denied',
            jsonb_build_object('reason', 'already_cancelled', 'appointment_id', _appointment_id));
    RAISE EXCEPTION 'Agendamento já cancelado.';
  END IF;

  IF _appointment.status NOT IN ('pending', 'confirmed') THEN
    INSERT INTO public.security_logs (user_id, barbershop_id, action, resource, status, metadata)
    VALUES (_caller_id::text, _appointment.barbershop_id::text, 'cancel_appointment', 'appointments', 'denied',
            jsonb_build_object('reason', 'invalid_state', 'status', _appointment.status));
    RAISE EXCEPTION 'Este agendamento não pode ser cancelado (status: %).', _appointment.status;
  END IF;

  -- 3. Rate limiting + risk increment on abuse
  _rl_key := 'cancel:' || _caller_id::text || ':' || _appointment.barbershop_id::text;
  SELECT count, reset_at INTO _rl FROM public.rate_limits WHERE key = _rl_key;

  IF _rl IS NOT NULL AND _rl.reset_at > _now THEN
    IF _rl.count >= 5 THEN
      -- Increment risk on rate limit hit
      PERFORM public.increment_risk(_caller_id, 2, 'cancel_abuse', _appointment.barbershop_id);
      INSERT INTO public.security_logs (user_id, barbershop_id, action, resource, status, metadata)
      VALUES (_caller_id::text, _appointment.barbershop_id::text, 'cancel_appointment', 'appointments', 'denied',
              jsonb_build_object('reason', 'rate_limited'));
      RAISE EXCEPTION 'Muitas tentativas de cancelamento. Aguarde antes de tentar novamente.';
    END IF;
    -- Increment risk at 3+ cancellations (medium warning)
    IF _rl.count >= 3 THEN
      PERFORM public.increment_risk(_caller_id, 1, 'cancel_frequency', _appointment.barbershop_id);
    END IF;
    UPDATE public.rate_limits SET count = count + 1 WHERE key = _rl_key;
  ELSE
    INSERT INTO public.rate_limits (key, count, reset_at)
    VALUES (_rl_key, 1, (_now + interval '1 hour'))
    ON CONFLICT (key) DO UPDATE SET count = 1, reset_at = (_now + interval '1 hour');
  END IF;

  -- 4. Barbershop config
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
            jsonb_build_object('reason', 'cancellation_disabled'));
    RAISE EXCEPTION 'Cancelamento pelo cliente não está habilitado nesta barbearia.';
  END IF;

  -- 5. Time check
  _appointment_ts := (_appointment.appointment_date::text || ' ' || _appointment.appointment_time::text)::timestamp AT TIME ZONE 'America/Sao_Paulo';
  _hours_until := EXTRACT(EPOCH FROM (_appointment_ts - _now)) / 3600.0;

  IF _hours_until <= 0 THEN
    RAISE EXCEPTION 'Não é possível cancelar um agendamento que já iniciou.';
  END IF;

  IF _hours_until < _shop.cancellation_min_hours THEN
    RAISE EXCEPTION 'Cancelamento indisponível. Faltam menos de % hora(s) para o horário.', _shop.cancellation_min_hours;
  END IF;

  -- 6. Update status
  UPDATE public.appointments SET status = 'cancelled' WHERE id = _appointment_id;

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
