CREATE OR REPLACE FUNCTION public.create_barbershop(_name text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = 'public'
AS $$
DECLARE
  _user_id uuid;
  _slug text;
  _barbershop_id uuid;
BEGIN
  _user_id := auth.uid();
  IF _user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  IF trim(_name) = '' OR length(trim(_name)) < 2 THEN
    RAISE EXCEPTION 'Nome deve ter pelo menos 2 caracteres';
  END IF;

  -- Generate unique slug
  _slug := public.generate_unique_slug(trim(_name));

  -- Create barbershop
  INSERT INTO public.barbershops (name, slug, status, plan)
  VALUES (trim(_name), _slug, 'pending_approval', 'basic')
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