
-- Add reminder tracking columns to appointments
ALTER TABLE public.appointments 
ADD COLUMN IF NOT EXISTS reminder_sent BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN IF NOT EXISTS reminder_2h_sent BOOLEAN NOT NULL DEFAULT false;

-- Create index for efficient reminder queries
CREATE INDEX IF NOT EXISTS idx_appointments_reminder_pending 
ON public.appointments (appointment_date, status) 
WHERE reminder_sent = false OR reminder_2h_sent = false;
