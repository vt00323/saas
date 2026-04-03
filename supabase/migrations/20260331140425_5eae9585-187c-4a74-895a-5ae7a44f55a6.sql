
-- Update handle_new_user to ONLY create profile, NOT barbershop
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- Create profile with pending status (no barbershop creation)
  INSERT INTO public.profiles (user_id, full_name, phone, birth_date, status)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'full_name', ''),
    COALESCE(NEW.raw_user_meta_data->>'phone', NULL),
    CASE 
      WHEN NEW.raw_user_meta_data->>'birth_date' IS NOT NULL 
           AND NEW.raw_user_meta_data->>'birth_date' != '' 
      THEN (NEW.raw_user_meta_data->>'birth_date')::date 
      ELSE NULL 
    END,
    'pending'
  );

  RETURN NEW;
END;
$$;

-- Ensure existing users with barbershops have proper user_barbershops entries
-- (migration safety: insert only if not already present)
INSERT INTO public.user_barbershops (user_id, barbershop_id, role)
SELECT DISTINCT p.user_id, ub_admin.barbershop_id, 'admin'
FROM public.profiles p
JOIN public.user_barbershops ub_admin ON ub_admin.user_id = p.user_id AND ub_admin.role = 'admin'
WHERE NOT EXISTS (
  SELECT 1 FROM public.user_barbershops ub2 
  WHERE ub2.user_id = p.user_id AND ub2.barbershop_id = ub_admin.barbershop_id AND ub2.role = 'admin'
)
ON CONFLICT DO NOTHING;
