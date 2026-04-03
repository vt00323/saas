
-- Create blocked times table
CREATE TABLE public.blocked_times (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  barber_id UUID NOT NULL REFERENCES public.barbers(id) ON DELETE CASCADE,
  blocked_date DATE NOT NULL,
  start_time TIME,
  end_time TIME,
  all_day BOOLEAN NOT NULL DEFAULT false,
  reason TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.blocked_times ENABLE ROW LEVEL SECURITY;

-- Anyone can view (needed for booking availability)
CREATE POLICY "Anyone can view blocked times"
  ON public.blocked_times FOR SELECT
  USING (true);

CREATE POLICY "Admins can insert blocked times"
  ON public.blocked_times FOR INSERT
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Admins can update blocked times"
  ON public.blocked_times FOR UPDATE
  USING (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Admins can delete blocked times"
  ON public.blocked_times FOR DELETE
  USING (public.has_role(auth.uid(), 'admin'));
