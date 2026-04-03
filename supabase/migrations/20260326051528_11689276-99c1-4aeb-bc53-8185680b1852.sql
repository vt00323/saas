
CREATE TABLE public.payment_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  barbershop_id uuid NOT NULL REFERENCES public.barbershops(id) ON DELETE CASCADE,
  pedido_id uuid REFERENCES public.pedidos(id) ON DELETE SET NULL,
  amount numeric NOT NULL DEFAULT 0,
  method text NOT NULL,
  status text NOT NULL,
  source text NOT NULL DEFAULT 'payment',
  metadata jsonb DEFAULT '{}'::jsonb,
  created_at timestamp with time zone NOT NULL DEFAULT now()
);

ALTER TABLE public.payment_logs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Tenant admins can view payment_logs"
  ON public.payment_logs FOR SELECT TO authenticated
  USING (
    barbershop_id IN (SELECT get_user_barbershop_ids(auth.uid()))
    OR has_role(auth.uid(), 'owner'::app_role)
  );

CREATE INDEX idx_payment_logs_barbershop ON public.payment_logs(barbershop_id);
CREATE INDEX idx_payment_logs_created ON public.payment_logs(created_at DESC);
