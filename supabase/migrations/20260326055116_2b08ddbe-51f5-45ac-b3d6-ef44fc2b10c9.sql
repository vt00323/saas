
-- Remove the unsafe "Users can update own appointments" policy
-- This forces ALL status changes to go through the cancel_appointment_secure RPC (SECURITY DEFINER)
DROP POLICY IF EXISTS "Users can update own appointments" ON public.appointments;
