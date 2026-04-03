
-- Create the update_updated_at_column function first
CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SET search_path = public;

-- Create barbershop settings table
CREATE TABLE public.barbershop_settings (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  name TEXT NOT NULL DEFAULT 'BarberBook',
  description TEXT DEFAULT '',
  address TEXT DEFAULT '',
  phone TEXT DEFAULT '',
  whatsapp TEXT DEFAULT '',
  instagram TEXT DEFAULT '',
  about TEXT DEFAULT '',
  business_hours JSONB DEFAULT '[
    {"day": "Segunda", "hours": ["08:00 - 12:00", "13:00 - 18:00"]},
    {"day": "Terça", "hours": ["08:00 - 12:00", "13:00 - 18:00"]},
    {"day": "Quarta", "hours": ["08:00 - 12:00", "13:00 - 18:00"]},
    {"day": "Quinta", "hours": ["08:00 - 12:00", "13:00 - 18:00"]},
    {"day": "Sexta", "hours": ["08:00 - 12:00", "13:00 - 18:00"]},
    {"day": "Sábado", "hours": ["08:00 - 12:00", "13:00 - 20:00"]}
  ]'::jsonb,
  payment_methods TEXT[] DEFAULT ARRAY['Dinheiro', 'Pix', 'Cartão'],
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

ALTER TABLE public.barbershop_settings ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can view barbershop settings"
ON public.barbershop_settings FOR SELECT USING (true);

CREATE POLICY "Admins can update barbershop settings"
ON public.barbershop_settings FOR UPDATE
USING (has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Admins can insert barbershop settings"
ON public.barbershop_settings FOR INSERT
WITH CHECK (has_role(auth.uid(), 'admin'::app_role));

INSERT INTO public.barbershop_settings (name) VALUES ('BarberBook');

CREATE TRIGGER update_barbershop_settings_updated_at
BEFORE UPDATE ON public.barbershop_settings
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();
