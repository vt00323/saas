
CREATE OR REPLACE FUNCTION public.generate_unique_slug(base_name text)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  base_slug text;
  final_slug text;
  counter int := 0;
BEGIN
  -- Normalize: lowercase, remove accents, replace spaces with hyphens, remove non-alphanumeric
  base_slug := lower(unaccent(base_name));
  base_slug := regexp_replace(base_slug, '[^a-z0-9\-]', '-', 'g');
  base_slug := regexp_replace(base_slug, '-+', '-', 'g');
  base_slug := trim(both '-' from base_slug);
  
  IF base_slug = '' THEN
    base_slug := 'barbearia';
  END IF;
  
  final_slug := base_slug;
  
  WHILE EXISTS (SELECT 1 FROM public.barbershops WHERE slug = final_slug) LOOP
    counter := counter + 1;
    final_slug := base_slug || '-' || counter;
  END LOOP;
  
  RETURN final_slug;
END;
$$;

-- Enable unaccent extension if not exists
CREATE EXTENSION IF NOT EXISTS unaccent;

-- Update handle_new_user to also create barbershop and link when barbershop_name is provided
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  _barbershop_name text;
  _barbershop_id uuid;
  _slug text;
BEGIN
  -- Create profile
  INSERT INTO public.profiles (user_id, full_name, phone)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'full_name', ''),
    COALESCE(NEW.raw_user_meta_data->>'phone', NULL)
  );

  -- Check if barbershop_name was provided (owner signup)
  _barbershop_name := NEW.raw_user_meta_data->>'barbershop_name';
  
  IF _barbershop_name IS NOT NULL AND _barbershop_name != '' THEN
    -- Generate unique slug
    _slug := public.generate_unique_slug(_barbershop_name);
    
    -- Create barbershop
    INSERT INTO public.barbershops (name, slug, status, plan)
    VALUES (_barbershop_name, _slug, 'trial', 'basic')
    RETURNING id INTO _barbershop_id;
    
    -- Create default barbershop settings
    INSERT INTO public.barbershop_settings (barbershop_id, name)
    VALUES (_barbershop_id, _barbershop_name);
    
    -- Link user to barbershop as admin
    INSERT INTO public.user_barbershops (user_id, barbershop_id, role)
    VALUES (NEW.id, _barbershop_id, 'admin');
    
    -- Assign admin role
    INSERT INTO public.user_roles (user_id, role)
    VALUES (NEW.id, 'admin')
    ON CONFLICT (user_id, role) DO NOTHING;
  END IF;

  RETURN NEW;
END;
$$;
