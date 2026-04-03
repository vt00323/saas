
-- 1. Change default for profiles.status to 'pending'
ALTER TABLE public.profiles ALTER COLUMN status SET DEFAULT 'pending';

-- 2. Update handle_new_user trigger to insert status = 'pending'
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  _barbershop_name text;
  _barbershop_id uuid;
  _slug text;
BEGIN
  -- Create profile with pending status
  INSERT INTO public.profiles (user_id, full_name, phone, status)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'full_name', ''),
    COALESCE(NEW.raw_user_meta_data->>'phone', NULL),
    'pending'
  );

  -- Check if barbershop_name was provided (owner signup)
  _barbershop_name := NEW.raw_user_meta_data->>'barbershop_name';
  
  IF _barbershop_name IS NOT NULL AND _barbershop_name != '' THEN
    _slug := public.generate_unique_slug(_barbershop_name);
    
    INSERT INTO public.barbershops (name, slug, status, plan)
    VALUES (_barbershop_name, _slug, 'trial', 'basic')
    RETURNING id INTO _barbershop_id;
    
    INSERT INTO public.barbershop_settings (barbershop_id, name)
    VALUES (_barbershop_id, _barbershop_name);
    
    INSERT INTO public.user_barbershops (user_id, barbershop_id, role)
    VALUES (NEW.id, _barbershop_id, 'admin');
    
    INSERT INTO public.user_roles (user_id, role)
    VALUES (NEW.id, 'admin')
    ON CONFLICT (user_id, role) DO NOTHING;
  END IF;

  RETURN NEW;
END;
$function$;
