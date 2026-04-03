
-- Melhoria 3: Índices de performance multi-tenant
CREATE INDEX IF NOT EXISTS idx_appointments_barbershop_id ON public.appointments(barbershop_id);
CREATE INDEX IF NOT EXISTS idx_barbers_barbershop_id ON public.barbers(barbershop_id);
CREATE INDEX IF NOT EXISTS idx_services_barbershop_id ON public.services(barbershop_id);
CREATE INDEX IF NOT EXISTS idx_products_barbershop_id ON public.products(barbershop_id);
CREATE INDEX IF NOT EXISTS idx_pedidos_barbershop_id ON public.pedidos(barbershop_id);
CREATE INDEX IF NOT EXISTS idx_comandas_barbershop_id ON public.comandas(barbershop_id);
CREATE INDEX IF NOT EXISTS idx_blocked_times_barbershop_id ON public.blocked_times(barbershop_id);
CREATE INDEX IF NOT EXISTS idx_work_schedules_barbershop_id ON public.work_schedules(barbershop_id);
CREATE INDEX IF NOT EXISTS idx_financial_accounts_barbershop_id ON public.financial_accounts(barbershop_id);
CREATE INDEX IF NOT EXISTS idx_recurring_appointments_barbershop_id ON public.recurring_appointments(barbershop_id);
CREATE INDEX IF NOT EXISTS idx_barbershop_settings_barbershop_id ON public.barbershop_settings(barbershop_id);
CREATE INDEX IF NOT EXISTS idx_notification_settings_barbershop_id ON public.notification_settings(barbershop_id);
CREATE INDEX IF NOT EXISTS idx_notification_logs_barbershop_id ON public.notification_logs(barbershop_id);
CREATE INDEX IF NOT EXISTS idx_activity_logs_barbershop_id ON public.activity_logs(barbershop_id);
CREATE INDEX IF NOT EXISTS idx_admin_plans_barbershop_id ON public.admin_plans(barbershop_id);
CREATE INDEX IF NOT EXISTS idx_push_subscriptions_barbershop_id ON public.push_subscriptions(barbershop_id);
CREATE INDEX IF NOT EXISTS idx_user_barbershops_user_id ON public.user_barbershops(user_id);
CREATE INDEX IF NOT EXISTS idx_user_barbershops_barbershop_id ON public.user_barbershops(barbershop_id);
CREATE INDEX IF NOT EXISTS idx_barbershops_slug ON public.barbershops(slug);

-- Melhoria 4: Expandir roles para owner/staff
-- Remover constraint CHECK existente (se houver) e adicionar nova
DO $$
BEGIN
  -- Drop existing check constraint on role if it exists
  IF EXISTS (
    SELECT 1 FROM information_schema.table_constraints
    WHERE table_name = 'user_barbershops' AND constraint_type = 'CHECK'
    AND constraint_name LIKE '%role%'
  ) THEN
    EXECUTE (
      SELECT 'ALTER TABLE public.user_barbershops DROP CONSTRAINT ' || constraint_name
      FROM information_schema.table_constraints
      WHERE table_name = 'user_barbershops' AND constraint_type = 'CHECK'
      AND constraint_name LIKE '%role%'
      LIMIT 1
    );
  END IF;
END $$;

ALTER TABLE public.user_barbershops
ADD CONSTRAINT user_barbershops_role_check
CHECK (role IN ('owner', 'admin', 'staff', 'client'));

-- Atualizar is_barbershop_admin para considerar owner também
CREATE OR REPLACE FUNCTION public.is_barbershop_admin(_user_id uuid, _barbershop_id uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.user_barbershops
    WHERE user_id = _user_id
      AND barbershop_id = _barbershop_id
      AND role IN ('admin', 'owner')
  )
$$;
