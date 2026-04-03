
ALTER TABLE public.barbershops
  ADD COLUMN IF NOT EXISTS advance_payment_enabled boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS advance_payment_type text NOT NULL DEFAULT 'none',
  ADD COLUMN IF NOT EXISTS advance_payment_value numeric NULL,
  ADD COLUMN IF NOT EXISTS booking_blocked boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS blocking_message text NULL;

ALTER TABLE public.appointments
  ADD COLUMN IF NOT EXISTS paid_amount numeric NULL,
  ADD COLUMN IF NOT EXISTS remaining_amount numeric NULL,
  ADD COLUMN IF NOT EXISTS payment_status text NOT NULL DEFAULT 'pending';

-- Validation trigger for advance_payment_type
CREATE OR REPLACE FUNCTION public.validate_advance_payment_type()
RETURNS trigger
LANGUAGE plpgsql
SET search_path TO 'public'
AS $$
BEGIN
  IF NEW.advance_payment_type NOT IN ('none', 'percentage', 'fixed', 'half') THEN
    RAISE EXCEPTION 'advance_payment_type inválido: %', NEW.advance_payment_type;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_validate_advance_payment_type ON public.barbershops;
CREATE TRIGGER trg_validate_advance_payment_type
  BEFORE INSERT OR UPDATE ON public.barbershops
  FOR EACH ROW
  EXECUTE FUNCTION public.validate_advance_payment_type();
