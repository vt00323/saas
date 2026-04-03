
-- Remover a policy antiga que exigia admin para insert (o trigger usa SECURITY DEFINER)
DROP POLICY IF EXISTS "Admins can insert activity logs" ON public.activity_logs;
