CREATE OR REPLACE FUNCTION public.cancel_appointment_secure(
  _appointment_id uuid
)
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
BEGIN
  -- 1. Fetch appointment ensuring it belongs to the calling user
  SELECT a.id, a.user_id, a.barbershop_id, a.barber_id, a.appointment_date, a.appointment_time, a.status,
         a.guest_name, a.guest_phone
  INTO _appointment
  FROM public.appointments a
  WHERE a.id = _appointment_id
    AND a.user_id = auth.uid();

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Agendamento não encontrado ou sem permissão.';
  END IF;

  -- 2. Check status
  IF _appointment.status NOT IN ('pending', 'confirmed') THEN
    RAISE EXCEPTION 'Este agendamento não pode ser cancelado (status: %).', _appointment.status;
  END IF;

  -- 3. Fetch barbershop cancellation config
  SELECT b.allow_client_cancellation, b.cancellation_min_hours
  INTO _shop
  FROM public.barbershops b
  WHERE b.id = _appointment.barbershop_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Barbearia não encontrada.';
  END IF;

  IF NOT _shop.allow_client_cancellation THEN
    RAISE EXCEPTION 'Cancelamento pelo cliente não está habilitado nesta barbearia.';
  END IF;

  -- 4. Calculate time difference using America/Sao_Paulo timezone
  _appointment_ts := (_appointment.appointment_date::text || ' ' || _appointment.appointment_time::text)::timestamp AT TIME ZONE 'America/Sao_Paulo';
  _hours_until := EXTRACT(EPOCH FROM (_appointment_ts - now())) / 3600.0;

  IF _hours_until <= 0 THEN
    RAISE EXCEPTION 'Não é possível cancelar um agendamento que já iniciou.';
  END IF;

  IF _hours_until < _shop.cancellation_min_hours THEN
    RAISE EXCEPTION 'Cancelamento indisponível. Faltam menos de % hora(s) para o horário.', _shop.cancellation_min_hours;
  END IF;

  -- 5. Update status
  UPDATE public.appointments
  SET status = 'cancelled'
  WHERE id = _appointment_id;

  RETURN jsonb_build_object(
    'success', true,
    'appointment_id', _appointment_id,
    'barber_id', _appointment.barber_id,
    'barbershop_id', _appointment.barbershop_id
  );
END;
$$;