
-- =====================================================
-- ÍNDICES COMPOSTOS PARA PERFORMANCE EM ESCALA
-- =====================================================

-- appointments: queries por barbearia + data (agenda diária)
CREATE INDEX IF NOT EXISTS idx_appointments_shop_date 
ON public.appointments (barbershop_id, appointment_date);

-- appointments: queries por barbearia + status
CREATE INDEX IF NOT EXISTS idx_appointments_shop_status 
ON public.appointments (barbershop_id, status);

-- appointments: lookup por user_id + status (meus agendamentos)
CREATE INDEX IF NOT EXISTS idx_appointments_user_status 
ON public.appointments (user_id, status) WHERE user_id IS NOT NULL;

-- pedidos: queries por barbearia + status (financeiro)
CREATE INDEX IF NOT EXISTS idx_pedidos_shop_status 
ON public.pedidos (barbershop_id, status);

-- pedidos: lookup por payment_id (webhook)
CREATE INDEX IF NOT EXISTS idx_pedidos_payment_id 
ON public.pedidos (payment_id) WHERE payment_id IS NOT NULL;

-- pedidos: anti-fraude pix (phone + status + created_at)
CREATE INDEX IF NOT EXISTS idx_pedidos_phone_pending 
ON public.pedidos (client_phone, status, created_at) 
WHERE status = 'pendente' AND client_phone IS NOT NULL;

-- fraud_events: queries por user + tempo
CREATE INDEX IF NOT EXISTS idx_fraud_events_user_created 
ON public.fraud_events (user_id, created_at) WHERE user_id IS NOT NULL;

-- work_schedules: queries por barbeiro + dia da semana
CREATE INDEX IF NOT EXISTS idx_work_schedules_barber_day 
ON public.work_schedules (barber_id, day_of_week);

-- blocked_times: queries por barbeiro + data
CREATE INDEX IF NOT EXISTS idx_blocked_times_barber_date 
ON public.blocked_times (barber_id, blocked_date);

-- integrations: lookup por barbearia + tipo + status
CREATE INDEX IF NOT EXISTS idx_integrations_shop_type_status 
ON public.integrations (barbershop_id, type, status);

-- activity_logs: queries por barbearia + tempo
CREATE INDEX IF NOT EXISTS idx_activity_logs_shop_created 
ON public.activity_logs (barbershop_id, created_at DESC);

-- notification_logs: queries por barbearia + tempo
CREATE INDEX IF NOT EXISTS idx_notification_logs_shop_created 
ON public.notification_logs (barbershop_id, created_at DESC);

-- comandas: queries por barbearia + status
CREATE INDEX IF NOT EXISTS idx_comandas_shop_status 
ON public.comandas (barbershop_id, status);

-- financial_accounts: queries por barbearia + tipo + status
CREATE INDEX IF NOT EXISTS idx_financial_shop_type_status 
ON public.financial_accounts (barbershop_id, type, status);

-- =====================================================
-- JOB QUEUE SYSTEM (PROCESSAMENTO ASSÍNCRONO)
-- =====================================================

CREATE TABLE IF NOT EXISTS public.job_queue (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  job_type text NOT NULL,
  payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  status text NOT NULL DEFAULT 'pending',
  priority integer NOT NULL DEFAULT 0,
  attempts integer NOT NULL DEFAULT 0,
  max_attempts integer NOT NULL DEFAULT 3,
  last_error text,
  locked_at timestamptz,
  locked_by text,
  scheduled_for timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now(),
  completed_at timestamptz,
  barbershop_id uuid REFERENCES public.barbershops(id)
);

-- Índice para worker: pegar jobs pendentes ordenados por prioridade
CREATE INDEX IF NOT EXISTS idx_job_queue_pending 
ON public.job_queue (status, priority DESC, scheduled_for) 
WHERE status = 'pending';

-- Índice para jobs travados (stuck detection)
CREATE INDEX IF NOT EXISTS idx_job_queue_locked 
ON public.job_queue (status, locked_at) 
WHERE status = 'processing';

-- Índice por tipo de job
CREATE INDEX IF NOT EXISTS idx_job_queue_type_status 
ON public.job_queue (job_type, status);

-- Dead-letter: jobs que falharam definitivamente
CREATE INDEX IF NOT EXISTS idx_job_queue_failed 
ON public.job_queue (status, created_at) 
WHERE status = 'failed';

-- RLS: apenas service_role e owner podem ver
ALTER TABLE public.job_queue ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Owner can view job_queue"
ON public.job_queue FOR SELECT
TO authenticated
USING (has_role(auth.uid(), 'owner'::app_role));

CREATE POLICY "Tenant admins can view own jobs"
ON public.job_queue FOR SELECT
TO authenticated
USING (barbershop_id IN (SELECT get_user_barbershop_ids(auth.uid())));

-- Função para enfileirar jobs
CREATE OR REPLACE FUNCTION public.enqueue_job(
  _job_type text,
  _payload jsonb,
  _barbershop_id uuid DEFAULT NULL,
  _priority integer DEFAULT 0,
  _max_attempts integer DEFAULT 3,
  _delay_seconds integer DEFAULT 0
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = 'public'
AS $$
DECLARE
  _job_id uuid;
BEGIN
  INSERT INTO public.job_queue (job_type, payload, barbershop_id, priority, max_attempts, scheduled_for)
  VALUES (_job_type, _payload, _barbershop_id, _priority, _max_attempts, now() + (_delay_seconds || ' seconds')::interval)
  RETURNING id INTO _job_id;
  
  RETURN _job_id;
END;
$$;

-- Função para worker pegar próximo job (com lock atômico)
CREATE OR REPLACE FUNCTION public.dequeue_jobs(_worker_id text, _batch_size integer DEFAULT 5)
RETURNS SETOF public.job_queue
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = 'public'
AS $$
BEGIN
  RETURN QUERY
  UPDATE public.job_queue
  SET status = 'processing',
      locked_at = now(),
      locked_by = _worker_id,
      attempts = attempts + 1
  WHERE id IN (
    SELECT id FROM public.job_queue
    WHERE status = 'pending'
      AND scheduled_for <= now()
    ORDER BY priority DESC, created_at ASC
    LIMIT _batch_size
    FOR UPDATE SKIP LOCKED
  )
  RETURNING *;
END;
$$;

-- Função para marcar job como completo
CREATE OR REPLACE FUNCTION public.complete_job(_job_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = 'public'
AS $$
BEGIN
  UPDATE public.job_queue
  SET status = 'completed', completed_at = now(), locked_at = NULL, locked_by = NULL
  WHERE id = _job_id;
END;
$$;

-- Função para marcar job como falho (com retry ou DLQ)
CREATE OR REPLACE FUNCTION public.fail_job(_job_id uuid, _error text)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = 'public'
AS $$
DECLARE
  _job RECORD;
BEGIN
  SELECT * INTO _job FROM public.job_queue WHERE id = _job_id;
  
  IF _job.attempts >= _job.max_attempts THEN
    -- Dead letter: falhou definitivamente
    UPDATE public.job_queue
    SET status = 'failed', last_error = _error, locked_at = NULL, locked_by = NULL
    WHERE id = _job_id;
  ELSE
    -- Retry com backoff exponencial (30s, 120s, 480s...)
    UPDATE public.job_queue
    SET status = 'pending',
        last_error = _error,
        locked_at = NULL,
        locked_by = NULL,
        scheduled_for = now() + (power(2, _job.attempts) * 30 || ' seconds')::interval
    WHERE id = _job_id;
  END IF;
END;
$$;

-- Função para liberar jobs travados (stuck > 5min)
CREATE OR REPLACE FUNCTION public.release_stuck_jobs()
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = 'public'
AS $$
DECLARE
  _count integer;
BEGIN
  UPDATE public.job_queue
  SET status = 'pending', locked_at = NULL, locked_by = NULL
  WHERE status = 'processing'
    AND locked_at < now() - interval '5 minutes';
  
  GET DIAGNOSTICS _count = ROW_COUNT;
  RETURN _count;
END;
$$;
