
-- Create admin_plans table to control plan-based access
CREATE TABLE public.admin_plans (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL UNIQUE,
  plan text NOT NULL DEFAULT 'basic',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.admin_plans ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own plan" ON public.admin_plans
  FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "Admins can manage plans" ON public.admin_plans
  FOR ALL USING (has_role(auth.uid(), 'admin'));

-- Insert plans: full for existing admin, basic for new admin
INSERT INTO public.admin_plans (user_id, plan) VALUES
  ('ab1a105c-2c1c-482d-8c22-4e446a8ed86d', 'full'),
  ('73edf778-5fea-4162-a38f-9d13d110393a', 'basic');

-- Trigger for updated_at
CREATE TRIGGER update_admin_plans_updated_at
  BEFORE UPDATE ON public.admin_plans
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();
