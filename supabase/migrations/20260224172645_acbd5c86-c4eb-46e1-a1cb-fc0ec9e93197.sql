
-- =============================================
-- FASE 1: MULTI-TENANT - TABELAS E MIGRAÇÃO
-- =============================================

-- 1.1 Criar tabela barbershops (tenant)
CREATE TABLE public.barbershops (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  plan TEXT NOT NULL DEFAULT 'basic',
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.barbershops ENABLE ROW LEVEL SECURITY;

-- 1.2 Criar tabela user_barbershops (vínculo)
CREATE TABLE public.user_barbershops (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  barbershop_id UUID NOT NULL REFERENCES public.barbershops(id) ON DELETE CASCADE,
  role TEXT NOT NULL CHECK (role IN ('admin', 'client')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(user_id, barbershop_id)
);

ALTER TABLE public.user_barbershops ENABLE ROW LEVEL SECURITY;

-- 1.3 Criar função is_barbershop_admin
CREATE OR REPLACE FUNCTION public.is_barbershop_admin(_user_id UUID, _barbershop_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.user_barbershops
    WHERE user_id = _user_id
      AND barbershop_id = _barbershop_id
      AND role = 'admin'
  )
$$;

-- POLICIES para barbershops
CREATE POLICY "Anyone can view active barbershops"
  ON public.barbershops FOR SELECT USING (is_active = true);

CREATE POLICY "Barbershop admins can update own barbershop"
  ON public.barbershops FOR UPDATE
  USING (public.is_barbershop_admin(auth.uid(), id));

CREATE POLICY "Super admins can manage all barbershops"
  ON public.barbershops FOR ALL
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

-- POLICIES para user_barbershops
CREATE POLICY "Users can view own links"
  ON public.user_barbershops FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Super admins can manage all links"
  ON public.user_barbershops FOR ALL
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Barbershop admins can view their links"
  ON public.user_barbershops FOR SELECT
  USING (public.is_barbershop_admin(auth.uid(), barbershop_id));

CREATE POLICY "Authenticated users can self-link as client"
  ON public.user_barbershops FOR INSERT
  WITH CHECK (auth.uid() = user_id AND role = 'client');

-- 1.4 Adicionar barbershop_id em todas as tabelas existentes
ALTER TABLE public.barbershop_settings ADD COLUMN barbershop_id UUID REFERENCES public.barbershops(id);
ALTER TABLE public.barbers ADD COLUMN barbershop_id UUID REFERENCES public.barbershops(id);
ALTER TABLE public.services ADD COLUMN barbershop_id UUID REFERENCES public.barbershops(id);
ALTER TABLE public.products ADD COLUMN barbershop_id UUID REFERENCES public.barbershops(id);
ALTER TABLE public.appointments ADD COLUMN barbershop_id UUID REFERENCES public.barbershops(id);
ALTER TABLE public.comandas ADD COLUMN barbershop_id UUID REFERENCES public.barbershops(id);
ALTER TABLE public.blocked_times ADD COLUMN barbershop_id UUID REFERENCES public.barbershops(id);
ALTER TABLE public.work_schedules ADD COLUMN barbershop_id UUID REFERENCES public.barbershops(id);
ALTER TABLE public.financial_accounts ADD COLUMN barbershop_id UUID REFERENCES public.barbershops(id);
ALTER TABLE public.recurring_appointments ADD COLUMN barbershop_id UUID REFERENCES public.barbershops(id);
ALTER TABLE public.pedidos ADD COLUMN barbershop_id UUID REFERENCES public.barbershops(id);
ALTER TABLE public.notification_settings ADD COLUMN barbershop_id UUID REFERENCES public.barbershops(id);
ALTER TABLE public.notification_logs ADD COLUMN barbershop_id UUID REFERENCES public.barbershops(id);
ALTER TABLE public.activity_logs ADD COLUMN barbershop_id UUID REFERENCES public.barbershops(id);
ALTER TABLE public.admin_plans ADD COLUMN barbershop_id UUID REFERENCES public.barbershops(id);
ALTER TABLE public.push_subscriptions ADD COLUMN barbershop_id UUID REFERENCES public.barbershops(id);

-- 1.5 Criar barbearia padrão e migrar dados existentes
INSERT INTO public.barbershops (id, name, slug, plan)
VALUES ('00000000-0000-0000-0000-000000000001'::uuid, 'Barbearia Padrão', 'barbearia-padrao', 'full');

UPDATE public.barbershop_settings SET barbershop_id = '00000000-0000-0000-0000-000000000001'::uuid WHERE barbershop_id IS NULL;
UPDATE public.barbers SET barbershop_id = '00000000-0000-0000-0000-000000000001'::uuid WHERE barbershop_id IS NULL;
UPDATE public.services SET barbershop_id = '00000000-0000-0000-0000-000000000001'::uuid WHERE barbershop_id IS NULL;
UPDATE public.products SET barbershop_id = '00000000-0000-0000-0000-000000000001'::uuid WHERE barbershop_id IS NULL;
UPDATE public.appointments SET barbershop_id = '00000000-0000-0000-0000-000000000001'::uuid WHERE barbershop_id IS NULL;
UPDATE public.comandas SET barbershop_id = '00000000-0000-0000-0000-000000000001'::uuid WHERE barbershop_id IS NULL;
UPDATE public.blocked_times SET barbershop_id = '00000000-0000-0000-0000-000000000001'::uuid WHERE barbershop_id IS NULL;
UPDATE public.work_schedules SET barbershop_id = '00000000-0000-0000-0000-000000000001'::uuid WHERE barbershop_id IS NULL;
UPDATE public.financial_accounts SET barbershop_id = '00000000-0000-0000-0000-000000000001'::uuid WHERE barbershop_id IS NULL;
UPDATE public.recurring_appointments SET barbershop_id = '00000000-0000-0000-0000-000000000001'::uuid WHERE barbershop_id IS NULL;
UPDATE public.pedidos SET barbershop_id = '00000000-0000-0000-0000-000000000001'::uuid WHERE barbershop_id IS NULL;
UPDATE public.notification_settings SET barbershop_id = '00000000-0000-0000-0000-000000000001'::uuid WHERE barbershop_id IS NULL;
UPDATE public.notification_logs SET barbershop_id = '00000000-0000-0000-0000-000000000001'::uuid WHERE barbershop_id IS NULL;
UPDATE public.activity_logs SET barbershop_id = '00000000-0000-0000-0000-000000000001'::uuid WHERE barbershop_id IS NULL;
UPDATE public.admin_plans SET barbershop_id = '00000000-0000-0000-0000-000000000001'::uuid WHERE barbershop_id IS NULL;
UPDATE public.push_subscriptions SET barbershop_id = '00000000-0000-0000-0000-000000000001'::uuid WHERE barbershop_id IS NULL;

-- Vincular admins existentes à barbearia padrão
INSERT INTO public.user_barbershops (user_id, barbershop_id, role)
SELECT ur.user_id, '00000000-0000-0000-0000-000000000001'::uuid, 'admin'
FROM public.user_roles ur
WHERE ur.role = 'admin'
ON CONFLICT (user_id, barbershop_id) DO NOTHING;

-- Vincular clientes existentes à barbearia padrão
INSERT INTO public.user_barbershops (user_id, barbershop_id, role)
SELECT DISTINCT a.user_id, '00000000-0000-0000-0000-000000000001'::uuid, 'client'
FROM public.appointments a
WHERE a.user_id IS NOT NULL
ON CONFLICT (user_id, barbershop_id) DO NOTHING;
