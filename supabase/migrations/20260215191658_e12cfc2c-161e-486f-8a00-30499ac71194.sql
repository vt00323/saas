
-- Create work schedules table for barber working hours
CREATE TABLE public.work_schedules (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  barber_id UUID NOT NULL REFERENCES public.barbers(id) ON DELETE CASCADE,
  name TEXT NOT NULL DEFAULT 'Expediente Padrão',
  day_of_week INTEGER NOT NULL CHECK (day_of_week >= 0 AND day_of_week <= 6),
  start_time TIME NOT NULL DEFAULT '08:00',
  end_time TIME NOT NULL DEFAULT '18:00',
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  UNIQUE(barber_id, day_of_week)
);

-- Enable RLS
ALTER TABLE public.work_schedules ENABLE ROW LEVEL SECURITY;

-- Anyone can view schedules (needed for booking)
CREATE POLICY "Anyone can view work schedules"
  ON public.work_schedules FOR SELECT
  USING (true);

-- Admins can manage
CREATE POLICY "Admins can insert work schedules"
  ON public.work_schedules FOR INSERT
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Admins can update work schedules"
  ON public.work_schedules FOR UPDATE
  USING (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Admins can delete work schedules"
  ON public.work_schedules FOR DELETE
  USING (public.has_role(auth.uid(), 'admin'));
