
-- Add idempotency flags to appointments
ALTER TABLE public.appointments ADD COLUMN IF NOT EXISTS booking_notified boolean NOT NULL DEFAULT false;
ALTER TABLE public.appointments ADD COLUMN IF NOT EXISTS confirmation_sent boolean NOT NULL DEFAULT false;
ALTER TABLE public.appointments ADD COLUMN IF NOT EXISTS payment_notified boolean NOT NULL DEFAULT false;

-- Add provider column to notification_logs
ALTER TABLE public.notification_logs ADD COLUMN IF NOT EXISTS provider text NOT NULL DEFAULT 'uazapi';
