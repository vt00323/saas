
-- 1. Add risk columns to profiles
ALTER TABLE public.profiles
ADD COLUMN IF NOT EXISTS risk_score integer NOT NULL DEFAULT 0,
ADD COLUMN IF NOT EXISTS risk_level text NOT NULL DEFAULT 'low';

-- 2. Auto-update risk_level trigger
CREATE OR REPLACE FUNCTION public.update_risk_level()
RETURNS trigger
LANGUAGE plpgsql
SET search_path TO 'public'
AS $$
BEGIN
  NEW.risk_level :=
    CASE
      WHEN NEW.risk_score >= 10 THEN 'blocked'
      WHEN NEW.risk_score >= 6 THEN 'high'
      WHEN NEW.risk_score >= 3 THEN 'medium'
      ELSE 'low'
    END;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_risk_level ON public.profiles;
CREATE TRIGGER trg_risk_level
BEFORE UPDATE OF risk_score ON public.profiles
FOR EACH ROW
EXECUTE FUNCTION public.update_risk_level();

-- 3. Central increment_risk function (SECURITY DEFINER)
CREATE OR REPLACE FUNCTION public.increment_risk(
  _user_id uuid,
  _points integer,
  _reason text,
  _barbershop_id uuid DEFAULT NULL
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
  UPDATE public.profiles
  SET risk_score = risk_score + _points
  WHERE user_id = _user_id;

  INSERT INTO public.fraud_events (user_id, barbershop_id, event_type, score, metadata)
  VALUES (_user_id, _barbershop_id, _reason, _points, jsonb_build_object('reason', _reason, 'points', _points));

  INSERT INTO public.security_logs (user_id, barbershop_id, action, resource, status, metadata)
  VALUES (_user_id::text, _barbershop_id::text, 'risk_increment', 'fraud_detection', 'flagged',
          jsonb_build_object('reason', _reason, 'points', _points));
END;
$$;

-- 4. Fraud events table
CREATE TABLE IF NOT EXISTS public.fraud_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  barbershop_id uuid REFERENCES public.barbershops(id) ON DELETE SET NULL,
  event_type text NOT NULL,
  score integer NOT NULL DEFAULT 0,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.fraud_events ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Owner can view fraud_events"
ON public.fraud_events FOR SELECT
TO authenticated
USING (has_role(auth.uid(), 'owner'::app_role));

CREATE POLICY "Tenant admins can view own fraud_events"
ON public.fraud_events FOR SELECT
TO authenticated
USING (barbershop_id IN (SELECT get_user_barbershop_ids(auth.uid())));

-- Indexes
CREATE INDEX IF NOT EXISTS idx_fraud_events_user ON public.fraud_events (user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_fraud_events_barbershop ON public.fraud_events (barbershop_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_fraud_events_type ON public.fraud_events (event_type);
CREATE INDEX IF NOT EXISTS idx_profiles_risk ON public.profiles (risk_level) WHERE risk_level != 'low';

-- 5. Risk decay function (reduces score by 1 for users inactive 24h+)
CREATE OR REPLACE FUNCTION public.decay_risk_scores()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
  UPDATE public.profiles
  SET risk_score = GREATEST(0, risk_score - 1)
  WHERE risk_score > 0;
END;
$$;

-- 6. Get risk level helper for edge functions
CREATE OR REPLACE FUNCTION public.get_user_risk_level(_user_id uuid)
RETURNS text
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $$
  SELECT COALESCE(risk_level, 'low') FROM public.profiles WHERE user_id = _user_id LIMIT 1;
$$;
