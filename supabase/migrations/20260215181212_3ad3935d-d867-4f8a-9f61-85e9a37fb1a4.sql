
-- Drop conflicting restrictive INSERT policies
DROP POLICY IF EXISTS "Users can create appointments" ON public.appointments;
DROP POLICY IF EXISTS "Allow guest appointments insert" ON public.appointments;

-- Create a single permissive INSERT policy that handles both cases
CREATE POLICY "Anyone can create appointments"
ON public.appointments
FOR INSERT
WITH CHECK (
  (auth.uid() IS NOT NULL AND auth.uid() = user_id)
  OR
  (user_id IS NULL AND guest_name IS NOT NULL AND guest_phone IS NOT NULL)
);
