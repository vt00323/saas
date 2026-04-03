
-- Unique slug only among non-deleted barbershops
CREATE UNIQUE INDEX IF NOT EXISTS barbershops_slug_unique_active ON public.barbershops (slug) WHERE deleted_at IS NULL;

-- Owner needs to see ALL barbershops (including deleted). Current public policy already filters deleted.
-- Drop and recreate the owner policy to explicitly allow seeing deleted ones
DROP POLICY IF EXISTS "Owner can manage all barbershops" ON public.barbershops;
CREATE POLICY "Owner can manage all barbershops" ON public.barbershops
FOR ALL TO authenticated
USING (has_role(auth.uid(), 'owner'::app_role))
WITH CHECK (has_role(auth.uid(), 'owner'::app_role));
