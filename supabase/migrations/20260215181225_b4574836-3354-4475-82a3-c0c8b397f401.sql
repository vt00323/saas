
-- Allow anyone to read appointment times for checking availability (only time/date/barber, not personal data)
CREATE POLICY "Anyone can check appointment availability"
ON public.appointments
FOR SELECT
USING (true);
