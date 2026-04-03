
-- Fix 1: Replace overly permissive profiles UPDATE policy with restricted one
DROP POLICY IF EXISTS "Users can update own profile" ON public.profiles;

CREATE POLICY "Users can update own profile safe fields"
ON public.profiles
FOR UPDATE
TO authenticated
USING (auth.uid() = user_id)
WITH CHECK (auth.uid() = user_id);

-- Create a trigger to prevent users from modifying sensitive fields
CREATE OR REPLACE FUNCTION public.protect_profile_sensitive_fields()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- Prevent users from changing sensitive fields
  IF NEW.risk_score IS DISTINCT FROM OLD.risk_score THEN
    NEW.risk_score := OLD.risk_score;
  END IF;
  IF NEW.risk_level IS DISTINCT FROM OLD.risk_level THEN
    NEW.risk_level := OLD.risk_level;
  END IF;
  IF NEW.status IS DISTINCT FROM OLD.status THEN
    NEW.status := OLD.status;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS protect_profile_sensitive_fields_trigger ON public.profiles;

CREATE TRIGGER protect_profile_sensitive_fields_trigger
BEFORE UPDATE ON public.profiles
FOR EACH ROW
EXECUTE FUNCTION public.protect_profile_sensitive_fields();

-- Fix 2: Ensure RLS is enabled on barbers_public and add SELECT policy
-- barbers_public is a view, so RLS on the underlying table (barbers) applies.
-- But if it's a table, enable RLS and add policy:
DO $$
BEGIN
  -- Check if barbers_public is a table (not a view)
  IF EXISTS (
    SELECT 1 FROM information_schema.tables 
    WHERE table_schema = 'public' AND table_name = 'barbers_public' AND table_type = 'BASE TABLE'
  ) THEN
    EXECUTE 'ALTER TABLE public.barbers_public ENABLE ROW LEVEL SECURITY';
    EXECUTE 'CREATE POLICY "Public read access to barbers_public" ON public.barbers_public FOR SELECT TO anon, authenticated USING (true)';
  END IF;
END;
$$;
