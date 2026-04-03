
-- 1. Alerts table
CREATE TABLE IF NOT EXISTS public.alerts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  barbershop_id uuid REFERENCES public.barbershops(id),
  user_id uuid,
  type text NOT NULL,
  severity text NOT NULL DEFAULT 'info',
  message text NOT NULL,
  metadata jsonb DEFAULT '{}'::jsonb,
  resolved boolean NOT NULL DEFAULT false,
  resolved_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_alerts_created ON public.alerts (created_at DESC);
CREATE INDEX idx_alerts_severity ON public.alerts (severity, resolved) WHERE resolved = false;
CREATE INDEX idx_alerts_barbershop ON public.alerts (barbershop_id, created_at DESC);

ALTER TABLE public.alerts ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Owner can manage all alerts"
  ON public.alerts FOR ALL TO authenticated
  USING (has_role(auth.uid(), 'owner'::app_role))
  WITH CHECK (has_role(auth.uid(), 'owner'::app_role));

CREATE POLICY "Tenant admins can view own alerts"
  ON public.alerts FOR SELECT TO authenticated
  USING (barbershop_id IN (SELECT get_user_barbershop_ids(auth.uid())));

-- 2. Tenant risk scores table
CREATE TABLE IF NOT EXISTS public.tenant_risk_scores (
  barbershop_id uuid PRIMARY KEY REFERENCES public.barbershops(id),
  score int NOT NULL DEFAULT 0,
  level text NOT NULL DEFAULT 'low',
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.tenant_risk_scores ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Owner can view all tenant_risk_scores"
  ON public.tenant_risk_scores FOR ALL TO authenticated
  USING (has_role(auth.uid(), 'owner'::app_role))
  WITH CHECK (has_role(auth.uid(), 'owner'::app_role));

CREATE POLICY "Tenant admins can view own risk"
  ON public.tenant_risk_scores FOR SELECT TO authenticated
  USING (barbershop_id IN (SELECT get_user_barbershop_ids(auth.uid())));

-- 3. Decision Engine RPC
CREATE OR REPLACE FUNCTION public.evaluate_risk_and_act(
  _user_id uuid,
  _barbershop_id uuid DEFAULT NULL,
  _context text DEFAULT 'general'
) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $$
DECLARE
  _score int;
  _level text;
  _action text := 'allow';
  _new_level text;
  _recent_fraud int;
  _recent_errors int;
BEGIN
  -- Get current user risk
  SELECT COALESCE(risk_score, 0), COALESCE(risk_level, 'low')
  INTO _score, _level
  FROM public.profiles WHERE user_id = _user_id;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('action', 'allow', 'risk_level', 'low', 'score', 0);
  END IF;

  -- Count recent fraud events (last 1h)
  SELECT COUNT(*) INTO _recent_fraud
  FROM public.fraud_events
  WHERE user_id = _user_id AND created_at > now() - interval '1 hour';

  -- Determine action based on score + recent activity
  IF _score >= 20 OR _level = 'blocked' THEN
    _action := 'block';
    _new_level := 'blocked';
  ELSIF _score >= 11 OR _level = 'high' THEN
    _action := 'restrict';
    _new_level := 'high';
  ELSIF _score >= 6 OR _level = 'medium' THEN
    _action := 'throttle';
    _new_level := 'medium';
  ELSE
    _action := 'allow';
    _new_level := 'low';
  END IF;

  -- Escalate if burst of fraud events
  IF _recent_fraud >= 5 AND _action = 'allow' THEN
    _action := 'throttle';
    _new_level := 'medium';
  ELSIF _recent_fraud >= 10 AND _action != 'block' THEN
    _action := 'block';
    _new_level := 'blocked';
    -- Auto-block
    UPDATE public.profiles SET risk_score = GREATEST(risk_score, 20) WHERE user_id = _user_id;
  END IF;

  -- Generate alert for high-severity actions
  IF _action IN ('block', 'restrict') THEN
    INSERT INTO public.alerts (barbershop_id, user_id, type, severity, message, metadata)
    VALUES (
      _barbershop_id,
      _user_id,
      CASE WHEN _action = 'block' THEN 'user_blocked' ELSE 'user_restricted' END,
      CASE WHEN _action = 'block' THEN 'critical' ELSE 'warning' END,
      CASE WHEN _action = 'block'
        THEN 'Usuário bloqueado automaticamente por risco elevado (score: ' || _score || ')'
        ELSE 'Usuário restrito por comportamento suspeito (score: ' || _score || ')'
      END,
      jsonb_build_object(
        'user_id', _user_id, 'score', _score, 'level', _new_level,
        'context', _context, 'recent_fraud_events', _recent_fraud
      )
    )
    ON CONFLICT DO NOTHING;
  END IF;

  -- Log the decision
  INSERT INTO public.security_logs (user_id, barbershop_id, action, resource, status, metadata)
  VALUES (
    _user_id::text, _barbershop_id::text,
    'risk_evaluation', 'decision_engine', _action,
    jsonb_build_object('score', _score, 'level', _new_level, 'context', _context, 'action', _action)
  );

  RETURN jsonb_build_object(
    'action', _action,
    'risk_level', _new_level,
    'score', _score,
    'recent_fraud_events', _recent_fraud
  );
END;
$$;

-- 4. Tenant risk increment RPC
CREATE OR REPLACE FUNCTION public.increment_tenant_risk(
  _barbershop_id uuid,
  _points int,
  _reason text
) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $$
DECLARE
  _new_score int;
  _new_level text;
BEGIN
  INSERT INTO public.tenant_risk_scores (barbershop_id, score, updated_at)
  VALUES (_barbershop_id, _points, now())
  ON CONFLICT (barbershop_id) DO UPDATE
  SET score = tenant_risk_scores.score + _points, updated_at = now();

  SELECT score INTO _new_score FROM public.tenant_risk_scores WHERE barbershop_id = _barbershop_id;

  _new_level := CASE
    WHEN _new_score >= 20 THEN 'blocked'
    WHEN _new_score >= 10 THEN 'high'
    WHEN _new_score >= 5 THEN 'medium'
    ELSE 'low'
  END;

  UPDATE public.tenant_risk_scores SET level = _new_level WHERE barbershop_id = _barbershop_id;

  -- Alert on high tenant risk
  IF _new_level IN ('high', 'blocked') THEN
    INSERT INTO public.alerts (barbershop_id, type, severity, message, metadata)
    VALUES (
      _barbershop_id,
      'tenant_risk_elevated',
      CASE WHEN _new_level = 'blocked' THEN 'critical' ELSE 'warning' END,
      'Tenant com risco elevado: ' || _reason || ' (score: ' || _new_score || ')',
      jsonb_build_object('score', _new_score, 'level', _new_level, 'reason', _reason)
    );
  END IF;
END;
$$;

-- 5. System alert generator RPC (for error rate, etc.)
CREATE OR REPLACE FUNCTION public.check_system_alerts()
RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $$
DECLARE
  _total int;
  _errors int;
  _error_rate numeric;
  _blocked_count int;
BEGIN
  -- Check error rate in last hour
  SELECT COUNT(*), COUNT(*) FILTER (WHERE status_code >= 400)
  INTO _total, _errors
  FROM public.request_logs WHERE created_at > now() - interval '1 hour';

  IF _total > 10 THEN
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

  -- Check newly blocked users
  SELECT COUNT(*) INTO _blocked_count
  FROM public.profiles
  WHERE risk_level = 'blocked' AND
    user_id NOT IN (
      SELECT (metadata->>'user_id')::uuid FROM public.alerts
      WHERE type = 'user_blocked' AND created_at > now() - interval '1 hour'
    );

  -- No action needed if already alerted
END;
$$;
