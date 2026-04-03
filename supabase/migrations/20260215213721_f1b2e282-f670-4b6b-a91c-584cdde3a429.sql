
-- Tabela de comandas
CREATE TABLE public.comandas (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  appointment_id UUID REFERENCES public.appointments(id) ON DELETE SET NULL,
  client_name TEXT NOT NULL,
  client_phone TEXT,
  barber_id UUID REFERENCES public.barbers(id) ON DELETE SET NULL,
  status TEXT NOT NULL DEFAULT 'aberta',
  payment_method TEXT,
  total NUMERIC NOT NULL DEFAULT 0,
  discount NUMERIC NOT NULL DEFAULT 0,
  notes TEXT,
  opened_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  closed_at TIMESTAMP WITH TIME ZONE,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Itens da comanda (serviços e produtos)
CREATE TABLE public.comanda_items (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  comanda_id UUID NOT NULL REFERENCES public.comandas(id) ON DELETE CASCADE,
  item_type TEXT NOT NULL DEFAULT 'service', -- 'service' ou 'product'
  item_name TEXT NOT NULL,
  item_id UUID, -- referência ao serviço ou produto original
  quantity INTEGER NOT NULL DEFAULT 1,
  unit_price NUMERIC NOT NULL DEFAULT 0,
  subtotal NUMERIC NOT NULL DEFAULT 0,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- RLS
ALTER TABLE public.comandas ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.comanda_items ENABLE ROW LEVEL SECURITY;

-- Políticas comandas
CREATE POLICY "Admins can view all comandas" ON public.comandas FOR SELECT USING (has_role(auth.uid(), 'admin'::app_role));
CREATE POLICY "Admins can insert comandas" ON public.comandas FOR INSERT WITH CHECK (has_role(auth.uid(), 'admin'::app_role));
CREATE POLICY "Admins can update comandas" ON public.comandas FOR UPDATE USING (has_role(auth.uid(), 'admin'::app_role));
CREATE POLICY "Admins can delete comandas" ON public.comandas FOR DELETE USING (has_role(auth.uid(), 'admin'::app_role));

-- Políticas comanda_items
CREATE POLICY "Admins can view all comanda items" ON public.comanda_items FOR SELECT USING (has_role(auth.uid(), 'admin'::app_role));
CREATE POLICY "Admins can insert comanda items" ON public.comanda_items FOR INSERT WITH CHECK (has_role(auth.uid(), 'admin'::app_role));
CREATE POLICY "Admins can update comanda items" ON public.comanda_items FOR UPDATE USING (has_role(auth.uid(), 'admin'::app_role));
CREATE POLICY "Admins can delete comanda items" ON public.comanda_items FOR DELETE USING (has_role(auth.uid(), 'admin'::app_role));
