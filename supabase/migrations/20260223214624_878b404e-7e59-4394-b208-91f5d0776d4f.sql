
-- Tabela pedidos para integração Mercado Pago
CREATE TABLE public.pedidos (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  appointment_id uuid REFERENCES public.appointments(id) ON DELETE SET NULL,
  client_name text NOT NULL,
  client_phone text,
  product_description text NOT NULL,
  amount numeric NOT NULL,
  payment_method text NOT NULL CHECK (payment_method IN ('pix', 'cartao', 'dinheiro')),
  payment_id text,
  pix_qr_code text,
  pix_qr_code_text text,
  status text NOT NULL DEFAULT 'pendente' CHECK (status IN ('pendente', 'pago', 'recusado', 'expirado')),
  created_at timestamptz NOT NULL DEFAULT now(),
  paid_at timestamptz
);

-- Enable RLS
ALTER TABLE public.pedidos ENABLE ROW LEVEL SECURITY;

-- Anyone can read pedidos (cliente verifica status sem login)
CREATE POLICY "Anyone can view pedidos"
ON public.pedidos FOR SELECT
USING (true);

-- Anyone can create pedidos (sem login)
CREATE POLICY "Anyone can create pedidos"
ON public.pedidos FOR INSERT
WITH CHECK (true);

-- Admins can update pedidos (marcar dinheiro como pago)
CREATE POLICY "Admins can update pedidos"
ON public.pedidos FOR UPDATE
USING (has_role(auth.uid(), 'admin'::app_role));

-- Admins can delete pedidos
CREATE POLICY "Admins can delete pedidos"
ON public.pedidos FOR DELETE
USING (has_role(auth.uid(), 'admin'::app_role));

-- Log activity trigger
CREATE TRIGGER log_pedidos_activity
AFTER INSERT OR UPDATE OR DELETE ON public.pedidos
FOR EACH ROW EXECUTE FUNCTION public.log_table_activity();
