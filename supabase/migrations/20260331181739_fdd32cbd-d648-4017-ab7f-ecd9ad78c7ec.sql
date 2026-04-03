
-- Fix get_system_health_stats to show 0% error rate when sample is too small (< 20 requests)
CREATE OR REPLACE FUNCTION public.get_system_health_stats()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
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
    'error_rate', CASE WHEN _total >= 20 THEN round((_errors::numeric / _total) * 100, 2) ELSE 0 END,
    'avg_response_ms', round(_avg_ms, 0), 'high_risk_users', _high_risk,
    'blocked_users', _blocked, 'fraud_events_24h', _fraud_24h
  );
END;
$$;

-- Fix check_system_alerts to require minimum 20 requests before alerting
CREATE OR REPLACE FUNCTION public.check_system_alerts()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _total int;
  _errors int;
  _error_rate numeric;
  _blocked_count int;
BEGIN
  SELECT COUNT(*), COUNT(*) FILTER (WHERE status_code >= 400)
  INTO _total, _errors
  FROM public.request_logs WHERE created_at > now() - interval '1 hour';

  IF _total > 20 THEN
    _error_rate := (_errors::numeric / _total) * 100;
    IF _error_rate > 10 THEN
      INSERT INTO public.alerts (type, severity, message, metadata)
      VALUES (
        'high_error_rate', 'critical',
        'Taxa de erro acima de 10%: ' || round(_error_rate, 1) || '% na última hora',
        jsonb_build_object('error_rate', round(_error_rate, 1), 'total', _total, 'errors', _errors)
      );
    END IF;
  END IF;

  SELECT COUNT(*) INTO _blocked_count
  FROM public.profiles
  WHERE risk_level = 'blocked' AND
    user_id NOT IN (
      SELECT (metadata->>'user_id')::uuid FROM public.alerts
      WHERE type = 'user_blocked' AND created_at > now() - interval '1 hour'
    );
END;
$$;
