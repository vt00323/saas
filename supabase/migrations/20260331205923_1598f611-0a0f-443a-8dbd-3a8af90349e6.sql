
-- Update create_barbershop to accept an optional plan_id parameter
CREATE OR REPLACE FUNCTION public.create_barbershop(_name text, _plan_id uuid DEFAULT NULL)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  _user_id uuid;
  _slug text;
  _barbershop_id uuid;
  _selected_plan_id uuid;
  _selected_plan_name text;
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

  -- Use provided plan_id or fallback to cheapest active plan
  IF _plan_id IS NOT NULL THEN
    SELECT id, name INTO _selected_plan_id, _selected_plan_name
    FROM plans WHERE id = _plan_id AND is_active = true;
    
    IF _selected_plan_id IS NULL THEN
      RAISE EXCEPTION 'Plano selecionado não encontrado ou inativo';
    END IF;
  ELSE
    SELECT id, name INTO _selected_plan_id, _selected_plan_name
    FROM plans WHERE is_active = true
    ORDER BY price ASC LIMIT 1;
  END IF;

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
  VALUES (trim(_name), _slug, 'pending_approval', COALESCE(_selected_plan_name, 'basic'), _selected_plan_id, _trial_end)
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
    'name', trim(_name),
    'slug', _slug,
    'plan', COALESCE(_selected_plan_name, 'basic'),
    'plan_id', _selected_plan_id
  );
END;
$$;
