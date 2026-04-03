
-- =============================================
-- SECURITY LAYER 1: Brute force login protection
-- =============================================
CREATE OR REPLACE FUNCTION public.check_login_attempt(_email text, _ip text DEFAULT NULL)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  _rl_key text;
  _rl RECORD;
  _now timestamptz := now();
  _count int;
  _wait_seconds int := 0;
  _blocked boolean := false;
BEGIN
  _rl_key := 'login:' || lower(trim(_email));
  SELECT count, reset_at INTO _rl FROM public.rate_limits WHERE key = _rl_key;
  IF _rl IS NOT NULL AND _rl.reset_at > _now THEN
    _count := _rl.count;
    IF _count >= 10 THEN
      _blocked := true;
    ELSIF _count >= 5 THEN
      _wait_seconds := 300;
    ELSIF _count >= 3 THEN
      _wait_seconds := 30;
    END IF;
  ELSE
    _count := 0;
  END IF;
  RETURN jsonb_build_object(
    'allowed', NOT _blocked AND _wait_seconds = 0,
    'attempts', _count,
    'wait_seconds', _wait_seconds,
    'blocked', _blocked
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.record_login_attempt(_email text, _success boolean, _ip text DEFAULT NULL, _user_agent text DEFAULT NULL)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  _rl_key text;
  _rl RECORD;
  _now timestamptz := now();
  _user_id uuid;
  _current_count int;
BEGIN
  _rl_key := 'login:' || lower(trim(_email));
  IF _success THEN
    DELETE FROM public.rate_limits WHERE key = _rl_key;
    SELECT id INTO _user_id FROM auth.users WHERE email = lower(trim(_email));
    INSERT INTO public.security_logs (user_id, action, resource, status, ip_address, metadata)
    VALUES (_user_id::text, 'login', 'auth', 'success', _ip,
      jsonb_build_object('email', lower(trim(_email)), 'user_agent', _user_agent));
    IF _user_id IS NOT NULL AND _ip IS NOT NULL THEN
      IF NOT EXISTS (
        SELECT 1 FROM public.security_logs
        WHERE user_id = _user_id::text AND action = 'login' AND status = 'success'
          AND ip_address = _ip AND created_at < _now
      ) THEN
        INSERT INTO public.security_logs (user_id, action, resource, status, ip_address, metadata)
        VALUES (_user_id::text, 'new_ip_login', 'auth', 'flagged', _ip,
          jsonb_build_object('email', lower(trim(_email)), 'reason', 'login_from_new_ip'));
        INSERT INTO public.alerts (type, severity, message, metadata, user_id)
        VALUES ('new_ip_login', 'warning',
          'Login detectado de novo IP para ' || lower(trim(_email)),
          jsonb_build_object('email', lower(trim(_email)), 'ip', _ip, 'user_id', _user_id),
          _user_id);
      END IF;
    END IF;
  ELSE
    SELECT count, reset_at INTO _rl FROM public.rate_limits WHERE key = _rl_key;
    IF _rl IS NOT NULL AND _rl.reset_at > _now THEN
      UPDATE public.rate_limits SET count = count + 1 WHERE key = _rl_key;
    ELSE
      INSERT INTO public.rate_limits (key, count, reset_at)
      VALUES (_rl_key, 1, _now + interval '30 minutes')
      ON CONFLICT (key) DO UPDATE SET count = 1, reset_at = _now + interval '30 minutes';
    END IF;
    INSERT INTO public.security_logs (user_id, action, resource, status, ip_address, metadata)
    VALUES (NULL, 'login_failed', 'auth', 'denied', _ip,
      jsonb_build_object('email', lower(trim(_email)), 'user_agent', _user_agent));
    SELECT count INTO _current_count FROM public.rate_limits WHERE key = _rl_key;
    IF _current_count >= 10 THEN
      SELECT id INTO _user_id FROM auth.users WHERE email = lower(trim(_email));
      IF _user_id IS NOT NULL THEN
        UPDATE public.profiles SET status = 'blocked' WHERE user_id = _user_id AND status = 'active';
        INSERT INTO public.security_logs (user_id, action, resource, status, ip_address, metadata)
        VALUES (_user_id::text, 'account_locked', 'auth', 'denied', _ip,
          jsonb_build_object('reason', 'brute_force_protection', 'attempts', 10));
        INSERT INTO public.alerts (type, severity, message, metadata, user_id)
        VALUES ('account_locked', 'critical',
          'Conta bloqueada por tentativas excessivas: ' || lower(trim(_email)),
          jsonb_build_object('email', lower(trim(_email)), 'ip', _ip, 'user_id', _user_id), _user_id);
        INSERT INTO public.owner_logs (event_type, description, severity, actor, metadata)
        VALUES ('account_locked', 'Conta bloqueada por força bruta: ' || lower(trim(_email)),
          'critical', 'system', jsonb_build_object('email', lower(trim(_email)), 'ip', _ip));
      END IF;
    END IF;
  END IF;
END;
$$;

-- =============================================
-- SECURITY LAYER 7: Action tokens
-- =============================================
CREATE TABLE IF NOT EXISTS public.action_tokens (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL,
  action_type TEXT NOT NULL,
  token TEXT NOT NULL UNIQUE,
  expires_at TIMESTAMPTZ NOT NULL,
  used_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.action_tokens ENABLE ROW LEVEL SECURITY;
CREATE POLICY "No direct access to action_tokens" ON public.action_tokens
FOR ALL TO authenticated USING (false);

CREATE OR REPLACE FUNCTION public.generate_action_token(_action_type text)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  _user_id uuid;
  _token text;
BEGIN
  _user_id := auth.uid();
  IF _user_id IS NULL THEN RAISE EXCEPTION 'Authentication required'; END IF;
  _token := encode(gen_random_bytes(32), 'hex');
  UPDATE public.action_tokens SET used_at = now()
  WHERE user_id = _user_id AND action_type = _action_type AND used_at IS NULL;
  INSERT INTO public.action_tokens (user_id, action_type, token, expires_at)
  VALUES (_user_id, _action_type, _token, now() + interval '10 minutes');
  INSERT INTO public.security_logs (user_id, action, resource, status, metadata)
  VALUES (_user_id::text, 'token_generated', _action_type, 'success',
    jsonb_build_object('action_type', _action_type));
  RETURN _token;
END;
$$;

CREATE OR REPLACE FUNCTION public.validate_action_token(_token text, _action_type text)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  _user_id uuid;
  _found RECORD;
BEGIN
  _user_id := auth.uid();
  IF _user_id IS NULL THEN RAISE EXCEPTION 'Authentication required'; END IF;
  SELECT * INTO _found FROM public.action_tokens
  WHERE token = _token AND action_type = _action_type AND user_id = _user_id
    AND used_at IS NULL AND expires_at > now();
  IF NOT FOUND THEN
    INSERT INTO public.security_logs (user_id, action, resource, status, metadata)
    VALUES (_user_id::text, 'token_validation_failed', _action_type, 'denied',
      jsonb_build_object('action_type', _action_type));
    RETURN false;
  END IF;
  UPDATE public.action_tokens SET used_at = now() WHERE id = _found.id;
  INSERT INTO public.security_logs (user_id, action, resource, status, metadata)
  VALUES (_user_id::text, 'token_validated', _action_type, 'success',
    jsonb_build_object('action_type', _action_type));
  RETURN true;
END;
$$;

CREATE OR REPLACE FUNCTION public.cleanup_expired_tokens()
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE _deleted int;
BEGIN
  DELETE FROM public.action_tokens WHERE expires_at < now() - interval '1 day';
  GET DIAGNOSTICS _deleted = ROW_COUNT;
  RETURN _deleted;
END;
$$;

-- =============================================
-- SECURITY LAYER 8: Security center stats
-- =============================================
CREATE OR REPLACE FUNCTION public.get_security_center_stats()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  _caller uuid;
  _failed_logins_24h int;
  _new_ip_logins_24h int;
  _blocked_users int;
  _critical_actions_24h int;
  _fraud_events_24h int;
  _locked_accounts_24h int;
BEGIN
  _caller := auth.uid();
  IF _caller IS NULL OR NOT public.is_owner(_caller) THEN
    RAISE EXCEPTION 'Access denied';
  END IF;
  SELECT COUNT(*) INTO _failed_logins_24h FROM public.security_logs
  WHERE action = 'login_failed' AND created_at > now() - interval '24 hours';
  SELECT COUNT(*) INTO _new_ip_logins_24h FROM public.security_logs
  WHERE action = 'new_ip_login' AND created_at > now() - interval '24 hours';
  SELECT COUNT(*) INTO _blocked_users FROM public.profiles WHERE status = 'blocked';
  SELECT COUNT(*) INTO _critical_actions_24h FROM public.security_logs
  WHERE status = 'denied' AND created_at > now() - interval '24 hours';
  SELECT COUNT(*) INTO _fraud_events_24h FROM public.fraud_events
  WHERE created_at > now() - interval '24 hours';
  SELECT COUNT(*) INTO _locked_accounts_24h FROM public.security_logs
  WHERE action = 'account_locked' AND created_at > now() - interval '24 hours';
  RETURN jsonb_build_object(
    'failed_logins_24h', _failed_logins_24h,
    'new_ip_logins_24h', _new_ip_logins_24h,
    'blocked_users', _blocked_users,
    'critical_actions_24h', _critical_actions_24h,
    'fraud_events_24h', _fraud_events_24h,
    'locked_accounts_24h', _locked_accounts_24h
  );
END;
$$;
