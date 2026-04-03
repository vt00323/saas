
-- Add availability override columns to barbers table
ALTER TABLE public.barbers
  ADD COLUMN IF NOT EXISTS is_available boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS unavailable_until timestamptz DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS unavailable_message text DEFAULT NULL;

-- Update the create_appointment_secure RPC to check barber availability
CREATE OR REPLACE FUNCTION public.create_appointment_secure(
  _barbershop_id uuid, _barber_id uuid, _service_id uuid,
  _appointment_date date, _appointment_time time without time zone,
  _user_id uuid DEFAULT NULL, _guest_name text DEFAULT NULL, _guest_phone text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  _appointment_id uuid;
  _day_of_week integer;
  _rl_key text;
  _rl RECORD;
  _now timestamptz := now();
  _risk text;
  _barber_available boolean;
  _barber_until timestamptz;
BEGIN
  -- Validate required fields
  IF _barbershop_id IS NULL OR _barber_id IS NULL OR _service_id IS NULL 
     OR _appointment_date IS NULL OR _appointment_time IS NULL THEN
    RAISE EXCEPTION 'Campos obrigatórios não preenchidos.';
  END IF;

  -- Must have either user_id or guest info
  IF _user_id IS NULL AND (_guest_name IS NULL OR _guest_phone IS NULL) THEN
    RAISE EXCEPTION 'Informe seus dados ou faça login.';
  END IF;

  -- Check tenant is active
  IF NOT EXISTS (
    SELECT 1 FROM public.barbershops 
    WHERE id = _barbershop_id AND is_active = true AND deleted_at IS NULL
    AND status NOT IN ('blocked', 'canceled')
    AND booking_blocked = false
  ) THEN
    RAISE EXCEPTION 'Agendamentos indisponíveis para esta barbearia.';
  END IF;

  -- Validate barber belongs to tenant and is active
  IF NOT EXISTS (
    SELECT 1 FROM public.barbers 
    WHERE id = _barber_id AND barbershop_id = _barbershop_id AND is_active = true
  ) THEN
    RAISE EXCEPTION 'Profissional não encontrado nesta barbearia.';
  END IF;

  -- ** NEW: Check barber availability override **
  SELECT is_available, unavailable_until INTO _barber_available, _barber_until
  FROM public.barbers WHERE id = _barber_id;

  IF NOT _barber_available THEN
    -- Check if auto-reopen time has passed
    IF _barber_until IS NOT NULL AND _barber_until <= _now THEN
      -- Auto-reopen: update barber status
      UPDATE public.barbers SET is_available = true, unavailable_until = NULL, unavailable_message = NULL
      WHERE id = _barber_id;
    ELSE
      RAISE EXCEPTION 'Este profissional está temporariamente indisponível.';
    END IF;
  END IF;

  -- Validate service belongs to tenant
  IF NOT EXISTS (
    SELECT 1 FROM public.services 
    WHERE id = _service_id AND barbershop_id = _barbershop_id AND is_active = true
  ) THEN
    RAISE EXCEPTION 'Serviço não encontrado nesta barbearia.';
  END IF;

  -- Check date is not in the past
  IF _appointment_date < CURRENT_DATE THEN
    RAISE EXCEPTION 'Não é possível agendar em data passada.';
  END IF;

  -- Check time is not in the past for today
  IF _appointment_date = CURRENT_DATE THEN
    IF _appointment_time <= CURRENT_TIME THEN
      RAISE EXCEPTION 'Horário já passou.';
    END IF;
  END IF;

  -- Check work schedule
  _day_of_week := EXTRACT(DOW FROM _appointment_date);
  IF NOT EXISTS (
    SELECT 1 FROM public.work_schedules
    WHERE barber_id = _barber_id
      AND barbershop_id = _barbershop_id
      AND day_of_week = _day_of_week
      AND is_active = true
      AND _appointment_time >= start_time
      AND _appointment_time < end_time
      AND (lunch_start IS NULL OR _appointment_time < lunch_start OR _appointment_time >= lunch_end)
  ) THEN
    RAISE EXCEPTION 'Horário fora do expediente do profissional.';
  END IF;

  -- Check blocked times
  IF EXISTS (
    SELECT 1 FROM public.blocked_times
    WHERE barber_id = _barber_id
      AND barbershop_id = _barbershop_id
      AND _appointment_date >= blocked_date
      AND _appointment_date <= COALESCE(end_date, blocked_date)
      AND (
        all_day = true
        OR (_appointment_time >= start_time AND _appointment_time < end_time)
      )
  ) THEN
    RAISE EXCEPTION 'Horário bloqueado pelo profissional.';
  END IF;

  -- Rate limit for guests
  IF _user_id IS NULL AND _guest_phone IS NOT NULL THEN
    _rl_key := 'booking:' || _guest_phone;
    SELECT count, reset_at INTO _rl FROM public.rate_limits WHERE key = _rl_key;
    IF _rl IS NOT NULL AND _rl.reset_at > _now THEN
      IF _rl.count >= 3 THEN
        RAISE EXCEPTION 'Muitos agendamentos em pouco tempo. Aguarde alguns minutos.';
      END IF;
      UPDATE public.rate_limits SET count = count + 1 WHERE key = _rl_key;
    ELSE
      INSERT INTO public.rate_limits (key, count, reset_at)
      VALUES (_rl_key, 1, _now + interval '10 minutes')
      ON CONFLICT (key) DO UPDATE SET count = 1, reset_at = _now + interval '10 minutes';
    END IF;
  END IF;

  -- Rate limit for authenticated users
  IF _user_id IS NOT NULL THEN
    SELECT COALESCE(risk_level, 'low') INTO _risk FROM public.profiles WHERE user_id = _user_id;
    IF _risk = 'blocked' THEN
      RAISE EXCEPTION 'Conta bloqueada por segurança.';
    END IF;
    _rl_key := 'booking:user:' || _user_id::text;
    SELECT count, reset_at INTO _rl FROM public.rate_limits WHERE key = _rl_key;
    IF _rl IS NOT NULL AND _rl.reset_at > _now THEN
      IF _rl.count >= 5 THEN
        RAISE EXCEPTION 'Muitos agendamentos em pouco tempo. Aguarde alguns minutos.';
      END IF;
      UPDATE public.rate_limits SET count = count + 1 WHERE key = _rl_key;
    ELSE
      INSERT INTO public.rate_limits (key, count, reset_at)
      VALUES (_rl_key, 1, _now + interval '10 minutes')
      ON CONFLICT (key) DO UPDATE SET count = 1, reset_at = _now + interval '10 minutes';
    END IF;
  END IF;

  -- Insert
  BEGIN
    INSERT INTO public.appointments (
      barbershop_id, barber_id, service_id,
      appointment_date, appointment_time,
      user_id, guest_name, guest_phone, status
    ) VALUES (
      _barbershop_id, _barber_id, _service_id,
      _appointment_date, _appointment_time,
      _user_id, _guest_name, _guest_phone, 'pending'
    ) RETURNING id INTO _appointment_id;
  EXCEPTION WHEN unique_violation THEN
    RAISE EXCEPTION 'Este horário acabou de ser reservado. Escolha outro horário.';
  END;

  RETURN jsonb_build_object(
    'success', true,
    'appointment_id', _appointment_id
  );
END;
$function$;
