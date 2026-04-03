
-- 2. Create plans table
CREATE TABLE public.plans (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  price numeric NOT NULL DEFAULT 0,
  limits jsonb NOT NULL DEFAULT '{}',
  recommended boolean NOT NULL DEFAULT false,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.plans ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Owner can manage plans" ON public.plans
  FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'owner'))
  WITH CHECK (public.has_role(auth.uid(), 'owner'));

CREATE POLICY "Anyone can view active plans" ON public.plans
  FOR SELECT USING (is_active = true);

CREATE TRIGGER update_plans_updated_at
  BEFORE UPDATE ON public.plans
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- 3. Add SaaS columns to barbershops
ALTER TABLE public.barbershops
  ADD COLUMN IF NOT EXISTS status text NOT NULL DEFAULT 'trial',
  ADD COLUMN IF NOT EXISTS plan_id uuid REFERENCES public.plans(id),
  ADD COLUMN IF NOT EXISTS trial_ends_at timestamptz DEFAULT (now() + interval '7 days'),
  ADD COLUMN IF NOT EXISTS billing_due_date date;

-- Update existing barbershops to 'active'
UPDATE public.barbershops SET status = 'active' WHERE is_active = true;

-- 4. Create tenant_plan_history table
CREATE TABLE public.tenant_plan_history (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  barbershop_id uuid NOT NULL REFERENCES public.barbershops(id) ON DELETE CASCADE,
  old_plan text,
  new_plan text,
  old_status text,
  new_status text,
  changed_by uuid,
  reason text,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.tenant_plan_history ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Owner can read tenant history" ON public.tenant_plan_history
  FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'owner'));

CREATE POLICY "Owner can insert tenant history" ON public.tenant_plan_history
  FOR INSERT TO authenticated
  WITH CHECK (public.has_role(auth.uid(), 'owner'));

-- 5. Create is_owner() function
CREATE OR REPLACE FUNCTION public.is_owner(_user_id uuid)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.user_roles
    WHERE user_id = _user_id AND role = 'owner'
  )
$$;

-- 6. Owner RLS for barbershops
CREATE POLICY "Owner can manage all barbershops" ON public.barbershops
  FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'owner'))
  WITH CHECK (public.has_role(auth.uid(), 'owner'));

-- 7. Owner can view all profiles
CREATE POLICY "Owner can view all profiles" ON public.profiles
  FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'owner'));

-- 8. Owner can view all user_barbershops
CREATE POLICY "Owner can view all user_barbershops" ON public.user_barbershops
  FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'owner'));
