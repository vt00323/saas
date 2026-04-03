
-- =============================================
-- MELHORIA 2: processed_webhooks table
-- =============================================
CREATE TABLE public.processed_webhooks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  webhook_id text NOT NULL UNIQUE,
  provider text NOT NULL DEFAULT 'mercado_pago',
  status text NOT NULL DEFAULT 'processed',
  received_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.processed_webhooks ENABLE ROW LEVEL SECURITY;

CREATE POLICY "No client access to processed_webhooks"
  ON public.processed_webhooks FOR ALL TO public USING (false);

CREATE POLICY "Owner can view processed_webhooks"
  ON public.processed_webhooks FOR SELECT TO authenticated
  USING (has_role(auth.uid(), 'owner'::app_role));

-- =============================================
-- MELHORIA 6 (LGPD): data_export_requests table
-- =============================================
CREATE TABLE public.data_export_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  status text NOT NULL DEFAULT 'pending',
  download_url text,
  expires_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.data_export_requests ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own export requests"
  ON public.data_export_requests FOR SELECT TO authenticated
  USING (user_id = auth.uid());

CREATE POLICY "Users can create own export requests"
  ON public.data_export_requests FOR INSERT TO authenticated
  WITH CHECK (user_id = auth.uid());

CREATE POLICY "Owner can view all export requests"
  ON public.data_export_requests FOR SELECT TO authenticated
  USING (has_role(auth.uid(), 'owner'::app_role));

-- =============================================
-- MELHORIA 6 (LGPD): consent_logs table
-- =============================================
CREATE TABLE public.consent_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  terms_version text NOT NULL,
  accepted_at timestamptz NOT NULL DEFAULT now(),
  ip_address text
);

ALTER TABLE public.consent_logs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own consent logs"
  ON public.consent_logs FOR SELECT TO authenticated
  USING (user_id = auth.uid());

CREATE POLICY "Users can create own consent logs"
  ON public.consent_logs FOR INSERT TO authenticated
  WITH CHECK (user_id = auth.uid());

CREATE POLICY "Owner can view all consent logs"
  ON public.consent_logs FOR SELECT TO authenticated
  USING (has_role(auth.uid(), 'owner'::app_role));

-- =============================================
-- MELHORIA 3: Update record_login_attempt to accept device_fingerprint
-- =============================================
CREATE OR REPLACE FUNCTION public.record_login_attempt(
  _email text,
  _success boolean,
  _ip text DEFAULT NULL,
  _user_agent text DEFAULT NULL,
  _device_fingerprint text DEFAULT NULL
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _action text;
  _status text;
  _meta jsonb;
BEGIN
  IF _success THEN
    _action := 'login_success';
    _status := 'allowed';
  ELSE
    _action := 'login_failed';
    _status := 'denied';
  END IF;

  _meta := jsonb_build_object(
    'email', _email,
    'user_agent', COALESCE(_user_agent, ''),
    'device_fingerprint', COALESCE(_device_fingerprint, '')
  );

  INSERT INTO security_logs (action, resource, status, ip_address, metadata)
  VALUES (_action, 'auth', _status, _ip, _meta);

  -- If successful login, check for new IP and new device
  IF _success AND _ip IS NOT NULL THEN
    -- Check for new IP
    IF NOT EXISTS (
      SELECT 1 FROM security_logs
      WHERE action = 'login_success'
        AND metadata->>'email' = _email
        AND ip_address = _ip
        AND created_at < now()
    ) THEN
      INSERT INTO security_logs (action, resource, status, ip_address, metadata)
      VALUES ('new_ip_login', 'auth', 'flagged', _ip, _meta);
    END IF;
  END IF;

  -- Check for new device fingerprint
  IF _success AND _device_fingerprint IS NOT NULL AND _device_fingerprint != '' THEN
    IF NOT EXISTS (
      SELECT 1 FROM security_logs
      WHERE action = 'login_success'
        AND metadata->>'email' = _email
        AND metadata->>'device_fingerprint' = _device_fingerprint
        AND created_at < now()
    ) THEN
      INSERT INTO security_logs (action, resource, status, ip_address, metadata)
      VALUES ('new_device_login', 'auth', 'flagged', _ip,
        _meta || jsonb_build_object('alert', 'Dispositivo nunca utilizado por este usuário'));
    END IF;
  END IF;
END;
$$;

-- =============================================
-- Update security center stats to include new device logins
-- =============================================
CREATE OR REPLACE FUNCTION public.get_security_center_stats()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _result jsonb;
BEGIN
  SELECT jsonb_build_object(
    'failed_logins_24h', (SELECT count(*) FROM security_logs WHERE action = 'login_failed' AND created_at > now() - interval '24 hours'),
    'new_ip_logins_24h', (SELECT count(*) FROM security_logs WHERE action = 'new_ip_login' AND created_at > now() - interval '24 hours'),
    'new_device_logins_24h', (SELECT count(*) FROM security_logs WHERE action = 'new_device_login' AND created_at > now() - interval '24 hours'),
    'blocked_users', (SELECT count(*) FROM profiles WHERE risk_level = 'blocked'),
    'critical_actions_24h', (SELECT count(*) FROM security_logs WHERE status = 'flagged' AND created_at > now() - interval '24 hours'),
    'fraud_events_24h', (SELECT count(*) FROM fraud_events WHERE created_at > now() - interval '24 hours'),
    'locked_accounts_24h', (SELECT count(*) FROM security_logs WHERE action = 'account_locked' AND created_at > now() - interval '24 hours')
  ) INTO _result;
  RETURN _result;
END;
$$;

-- =============================================
-- MELHORIA 6 (LGPD): RPC for account deletion (anonimização)
-- =============================================
CREATE OR REPLACE FUNCTION public.request_account_deletion(_user_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- Only allow users to delete their own account
  IF _user_id != auth.uid() THEN
    RAISE EXCEPTION 'Unauthorized';
  END IF;

  -- Anonymize profile
  UPDATE profiles
  SET full_name = '[removido]',
      phone = '[removido]',
      birth_date = NULL,
      status = 'deleted'
  WHERE user_id = _user_id;

  -- Log the deletion
  INSERT INTO security_logs (user_id, action, resource, status, metadata)
  VALUES (_user_id::text, 'account_deletion', 'lgpd', 'allowed',
    jsonb_build_object('type', 'user_requested_deletion'));

  INSERT INTO owner_logs (event_type, description, severity, actor, actor_id)
  VALUES ('account_deletion', 'Usuário solicitou exclusão de conta (LGPD)', 'warning', 'user', _user_id::text);
END;
$$;
