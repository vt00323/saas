
-- 1. Update create_barbershop to auto-link plan_id based on cheapest active plan
CREATE OR REPLACE FUNCTION public.create_barbershop(_name text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _user_id uuid;
  _slug text;
  _barbershop_id uuid;
  _default_plan_id uuid;
  _default_plan_name text;
  _trial_enabled boolean;
  _trial_days integer;
  _trial_end timestamptz;
BEGIN
  _user_id := auth.uid();
  IF _user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  IF trim(_name) = '' OR length(trim(_name)) < 2 THEN
    RAISE EXCEPTION 'Nome deve ter pelo menos 2 caracteres';
  END IF;

  -- Get default plan (cheapest active plan)
  SELECT id, name INTO _default_plan_id, _default_plan_name
  FROM plans WHERE is_active = true
  ORDER BY price ASC LIMIT 1;

  -- Check trial settings
  SELECT 
    COALESCE((SELECT (value)::text::boolean FROM owner_settings WHERE key = 'free_trial_enabled'), false),
    COALESCE((SELECT (value)::text::integer FROM owner_settings WHERE key = 'free_trial_days'), 7)
  INTO _trial_enabled, _trial_days;

  IF _trial_enabled THEN
    _trial_end := now() + (_trial_days || ' days')::interval;
  ELSE
    _trial_end := now() + interval '7 days';
  END IF;

  -- Generate unique slug
  _slug := public.generate_unique_slug(trim(_name));

  -- Create barbershop with plan linked
  INSERT INTO public.barbershops (name, slug, status, plan, plan_id, trial_ends_at)
  VALUES (trim(_name), _slug, 'pending_approval', COALESCE(_default_plan_name, 'basic'), _default_plan_id, _trial_end)
  RETURNING id INTO _barbershop_id;

  -- Create default settings
  INSERT INTO public.barbershop_settings (barbershop_id, name)
  VALUES (_barbershop_id, trim(_name));

  -- Link user as admin
  INSERT INTO public.user_barbershops (user_id, barbershop_id, role)
  VALUES (_user_id, _barbershop_id, 'admin');

  -- Add admin role if not present
  INSERT INTO public.user_roles (user_id, role)
  VALUES (_user_id, 'admin')
  ON CONFLICT (user_id, role) DO NOTHING;

  RETURN jsonb_build_object(
    'id', _barbershop_id,
    'slug', _slug,
    'name', trim(_name)
  );
END;
$$;

-- 2. Link existing unlinked barbershops to the cheapest plan
UPDATE barbershops 
SET plan_id = (SELECT id FROM plans WHERE is_active = true ORDER BY price ASC LIMIT 1),
    plan = COALESCE((SELECT name FROM plans WHERE is_active = true ORDER BY price ASC LIMIT 1), plan)
WHERE plan_id IS NULL;

-- 3. Auto-sync plan name when plan_id changes
CREATE OR REPLACE FUNCTION public.sync_plan_name_on_update()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.plan_id IS DISTINCT FROM OLD.plan_id THEN
    IF NEW.plan_id IS NOT NULL THEN
      SELECT name INTO NEW.plan FROM plans WHERE id = NEW.plan_id;
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_sync_plan_name ON barbershops;
CREATE TRIGGER trg_sync_plan_name
  BEFORE UPDATE ON barbershops
  FOR EACH ROW
  EXECUTE FUNCTION sync_plan_name_on_update();
