
-- 1. Create categories table
CREATE TABLE public.categories (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  nome TEXT NOT NULL,
  descricao TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 2. Create plan_categories junction table
CREATE TABLE public.plan_categories (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  plan_id UUID NOT NULL REFERENCES public.plans(id) ON DELETE CASCADE,
  category_id UUID NOT NULL REFERENCES public.categories(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(plan_id, category_id)
);

-- 3. Enable RLS
ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.plan_categories ENABLE ROW LEVEL SECURITY;

-- 4. Categories RLS: everyone can read, only owner can modify
CREATE POLICY "Anyone can read categories"
  ON public.categories FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Owner can insert categories"
  ON public.categories FOR INSERT
  TO authenticated
  WITH CHECK (public.is_owner(auth.uid()));

CREATE POLICY "Owner can update categories"
  ON public.categories FOR UPDATE
  TO authenticated
  USING (public.is_owner(auth.uid()))
  WITH CHECK (public.is_owner(auth.uid()));

CREATE POLICY "Owner can delete categories"
  ON public.categories FOR DELETE
  TO authenticated
  USING (public.is_owner(auth.uid()));

-- 5. Plan_categories RLS: everyone can read, only owner can modify
CREATE POLICY "Anyone can read plan_categories"
  ON public.plan_categories FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Owner can insert plan_categories"
  ON public.plan_categories FOR INSERT
  TO authenticated
  WITH CHECK (public.is_owner(auth.uid()));

CREATE POLICY "Owner can delete plan_categories"
  ON public.plan_categories FOR DELETE
  TO authenticated
  USING (public.is_owner(auth.uid()));

-- 6. Create check_plan_access function
CREATE OR REPLACE FUNCTION public.check_plan_access(_user_id UUID, _category TEXT)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM user_barbershops ub
    JOIN barbershops b ON b.id = ub.barbershop_id
    JOIN plan_categories pc ON pc.plan_id = b.plan_id
    JOIN categories c ON c.id = pc.category_id
    WHERE ub.user_id = _user_id
      AND lower(c.nome) = lower(_category)
  )
$$;

-- 7. Updated_at trigger for categories
CREATE TRIGGER update_categories_updated_at
  BEFORE UPDATE ON public.categories
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();
