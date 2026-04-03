
-- Add reschedule_count column to appointments
ALTER TABLE public.appointments ADD COLUMN IF NOT EXISTS reschedule_count integer NOT NULL DEFAULT 0;

-- Create reschedule_appointment_secure RPC
CREATE OR REPLACE FUNCTION public.reschedule_appointment_secure(
  _appointment_id uuid,
  _new_date date,
  _new_time time,
  _user_id uuid
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _appt record;
  _old_date date;
  _old_time time;
  _barbershop_id uuid;
  _barber_id uuid;
BEGIN
  -- Fetch appointment and verify ownership
  SELECT a.id, a.user_id, a.status, a.appointment_date, a.appointment_time,
         a.barber_id, a.barbershop_id, a.reschedule_count, a.service_id
  INTO _appt
  FROM appointments a
  WHERE a.id = _appointment_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Agendamento não encontrado';
  END IF;

  IF _appt.user_id != _user_id THEN
    RAISE EXCEPTION 'Sem permissão para reagendar este agendamento';
  END IF;

  IF _appt.status NOT IN ('confirmed', 'pending') THEN
    RAISE EXCEPTION 'Apenas agendamentos pendentes ou confirmados podem ser reagendados';
  END IF;

  IF _appt.reschedule_count >= 2 THEN
    RAISE EXCEPTION 'Limite de reagendamentos atingido (máximo 2)';
  END IF;

  -- Check minimum 1 hour before current appointment
  IF (_appt.appointment_date + _appt.appointment_time) <= (now() AT TIME ZONE 'America/Sao_Paulo' + interval '1 hour') THEN
    RAISE EXCEPTION 'Não é possível reagendar com menos de 1 hora de antecedência';
  END IF;

  -- Check new date is not in the past
  IF _new_date < (now() AT TIME ZONE 'America/Sao_Paulo')::date THEN
    RAISE EXCEPTION 'A nova data não pode ser no passado';
  END IF;

  _old_date := _appt.appointment_date;
  _old_time := _appt.appointment_time;
  _barbershop_id := _appt.barbershop_id;
  _barber_id := _appt.barber_id;

  -- Check for double-booking (the unique index will also enforce this)
  IF EXISTS (
    SELECT 1 FROM appointments
    WHERE barber_id = _barber_id
      AND appointment_date = _new_date
      AND appointment_time = _new_time
      AND status IN ('pending', 'confirmed')
      AND id != _appointment_id
  ) THEN
    RAISE EXCEPTION 'Horário indisponível';
  END IF;

  -- Update appointment
  UPDATE appointments
  SET appointment_date = _new_date,
      appointment_time = _new_time,
      reschedule_count = reschedule_count + 1
  WHERE id = _appointment_id;

  -- Log in activity_logs
  INSERT INTO activity_logs (action, entity_type, entity_id, description, barbershop_id, user_id)
  VALUES (
    'appointment_rescheduled',
    'appointment',
    _appointment_id::text,
    format('Agendamento reagendado de %s %s para %s %s', _old_date, _old_time::text, _new_date, _new_time::text),
    _barbershop_id,
    _user_id::text
  );

  RETURN jsonb_build_object(
    'success', true,
    'barber_id', _barber_id,
    'barbershop_id', _barbershop_id,
    'old_date', _old_date,
    'old_time', _old_time,
    'new_date', _new_date,
    'new_time', _new_time
  );
END;
$$;
