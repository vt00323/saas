-- Update status check to include 'cancelado'
ALTER TABLE public.pedidos DROP CONSTRAINT pedidos_status_check;
ALTER TABLE public.pedidos ADD CONSTRAINT pedidos_status_check CHECK (status = ANY (ARRAY['pendente'::text, 'pago'::text, 'recusado'::text, 'expirado'::text, 'cancelado'::text]));

-- Update payment_method check to include 'debito'
ALTER TABLE public.pedidos DROP CONSTRAINT pedidos_payment_method_check;
ALTER TABLE public.pedidos ADD CONSTRAINT pedidos_payment_method_check CHECK (payment_method = ANY (ARRAY['pix'::text, 'cartao'::text, 'debito'::text, 'dinheiro'::text]));