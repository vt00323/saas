
-- Fix: Drop the SECURITY DEFINER view and recreate with SECURITY INVOKER
DROP VIEW IF EXISTS public.available_slots;
CREATE VIEW public.available_slots
WITH (security_invoker = true) AS
SELECT appointment_date, appointment_time, barber_id, barbershop_id
FROM public.appointments
WHERE status <> 'cancelled';
