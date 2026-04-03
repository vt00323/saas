
-- Add phone and notification preference columns to barbers table
ALTER TABLE public.barbers ADD COLUMN IF NOT EXISTS phone TEXT;
ALTER TABLE public.barbers ADD COLUMN IF NOT EXISTS receive_whatsapp_notification BOOLEAN NOT NULL DEFAULT false;
