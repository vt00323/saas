ALTER TABLE public.barbershops 
  ADD COLUMN IF NOT EXISTS allow_client_cancellation boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS cancellation_min_hours integer NOT NULL DEFAULT 2;