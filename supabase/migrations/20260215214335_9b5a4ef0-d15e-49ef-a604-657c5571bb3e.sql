
-- Tabela de agendamentos recorrentes
CREATE TABLE public.recurring_appointments (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  client_name TEXT NOT NULL,
  client_phone TEXT,
  user_id UUID,
  barber_id UUID REFERENCES public.barbers(id) ON DELETE SET NULL,
  service_id UUID REFERENCES public.services(id) ON DELETE SET NULL,
  day_of_week INTEGER NOT NULL, -- 0=Domingo, 1=Segunda...6=Sábado
  preferred_time TIME NOT NULL,
  recurrence_type TEXT NOT NULL DEFAULT 'weekly', -- 'weekly' ou 'biweekly' ou 'monthly'
  is_active BOOLEAN NOT NULL DEFAULT true,
  notes TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

ALTER TABLE public.recurring_appointments ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins can view all recurring appointments" ON public.recurring_appointments FOR SELECT USING (has_role(auth.uid(), 'admin'::app_role));
CREATE POLICY "Admins can insert recurring appointments" ON public.recurring_appointments FOR INSERT WITH CHECK (has_role(auth.uid(), 'admin'::app_role));
CREATE POLICY "Admins can update recurring appointments" ON public.recurring_appointments FOR UPDATE USING (has_role(auth.uid(), 'admin'::app_role));
CREATE POLICY "Admins can delete recurring appointments" ON public.recurring_appointments FOR DELETE USING (has_role(auth.uid(), 'admin'::app_role));

CREATE TRIGGER update_recurring_appointments_updated_at
BEFORE UPDATE ON public.recurring_appointments
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();
