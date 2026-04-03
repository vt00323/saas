
CREATE OR REPLACE FUNCTION public.check_tenant_not_blocked()
RETURNS trigger AS $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM public.barbershops
    WHERE id = NEW.barbershop_id
    AND status IN ('blocked', 'canceled')
  ) THEN
    RAISE EXCEPTION 'Tenant bloqueado - agendamentos não permitidos';
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public';

CREATE TRIGGER prevent_blocked_appointments
  BEFORE INSERT ON public.appointments
  FOR EACH ROW
  EXECUTE FUNCTION public.check_tenant_not_blocked();
