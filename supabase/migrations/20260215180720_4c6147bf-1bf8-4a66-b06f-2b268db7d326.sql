
-- Add guest columns to appointments for guest bookings
ALTER TABLE public.appointments 
  ALTER COLUMN user_id DROP NOT NULL,
  ADD COLUMN guest_name TEXT,
  ADD COLUMN guest_phone TEXT;

-- Update RLS: allow inserts without auth for guest bookings
CREATE POLICY "Allow guest appointments insert"
ON public.appointments
FOR INSERT
WITH CHECK (
  (auth.uid() IS NOT NULL AND auth.uid() = user_id)
  OR
  (user_id IS NULL AND guest_name IS NOT NULL AND guest_phone IS NOT NULL)
);
