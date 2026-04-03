
-- Create request_logs table
CREATE TABLE IF NOT EXISTS public.request_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid,
  barbershop_id uuid REFERENCES public.barbershops(id),
  endpoint text NOT NULL,
  method text NOT NULL DEFAULT 'POST',
  status_code int NOT NULL DEFAULT 200,
  response_time_ms int,
  ip text,
  user_agent text,
  metadata jsonb DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_request_logs_created_at ON public.request_logs (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_request_logs_barbershop ON public.request_logs (barbershop_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_request_logs_endpoint ON public.request_logs (endpoint, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_request_logs_status ON public.request_logs (status_code) WHERE status_code >= 400;

ALTER TABLE public.request_logs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Owner can view all request_logs"
  ON public.request_logs FOR SELECT TO authenticated
  USING (has_role(auth.uid(), 'owner'::app_role));

CREATE POLICY "Tenant admins can view own request_logs"
  ON public.request_logs FOR SELECT TO authenticated
  USING (barbershop_id IN (SELECT get_user_barbershop_ids(auth.uid())));

-- RPC to log requests
CREATE OR REPLACE FUNCTION public.log_request(
  _endpoint text, _method text DEFAULT 'POST', _status_code int DEFAULT 200,
  _response_time_ms int DEFAULT NULL, _user_id uuid DEFAULT NULL,
  _barbershop_id uuid DEFAULT NULL, _ip text DEFAULT NULL,
  _user_agent text DEFAULT NULL, _metadata jsonb DEFAULT '{}'::jsonb
) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
BEGIN
  INSERT INTO public.request_logs (endpoint, method, status_code, response_time_ms, user_id, barbershop_id, ip, user_agent, metadata)
  VALUES (_endpoint, _method, _status_code, _response_time_ms, _user_id, _barbershop_id, _ip, _user_agent, _metadata);
END;
$$;

-- System health stats RPC
CREATE OR REPLACE FUNCTION public.get_system_health_stats()
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE
  _result jsonb; _total int; _errors int; _avg_ms numeric;
  _high_risk int; _blocked int; _fraud_24h int;
BEGIN
  IF NOT has_role(auth.uid(), 'owner'::app_role) THEN RAISE EXCEPTION 'Access denied'; END IF;
  SELECT COUNT(*), COUNT(*) FILTER (WHERE status_code >= 400), COALESCE(AVG(response_time_ms), 0)
  INTO _total, _errors, _avg_ms FROM public.request_logs WHERE created_at > now() - interval '24 hours';
  SELECT COUNT(*) INTO _high_risk FROM public.profiles WHERE risk_level IN ('high', 'blocked');
  SELECT COUNT(*) INTO _blocked FROM public.profiles WHERE risk_level = 'blocked';
  SELECT COUNT(*) INTO _fraud_24h FROM public.fraud_events WHERE created_at > now() - interval '24 hours';
  RETURN jsonb_build_object(
    'requests_24h', _total, 'errors_24h', _errors,
    'error_rate', CASE WHEN _total > 0 THEN round((_errors::numeric / _total) * 100, 2) ELSE 0 END,
    'avg_response_ms', round(_avg_ms, 0), 'high_risk_users', _high_risk,
    'blocked_users', _blocked, 'fraud_events_24h', _fraud_24h
  );
END;
$$;

-- Cleanup old logs
CREATE OR REPLACE FUNCTION public.cleanup_old_request_logs()
RETURNS int LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE _deleted int;
BEGIN
  DELETE FROM public.request_logs WHERE created_at < now() - interval '30 days';
  GET DIAGNOSTICS _deleted = ROW_COUNT;
  RETURN _deleted;
END;
$$;
