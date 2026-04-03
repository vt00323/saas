
-- Add deleted_at column for soft delete
ALTER TABLE public.barbershops ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMPTZ DEFAULT NULL;

-- Update public SELECT RLS to exclude soft-deleted barbershops
DROP POLICY IF EXISTS "Anyone can view active barbershops" ON public.barbershops;
CREATE POLICY "Anyone can view active barbershops" ON public.barbershops
FOR SELECT TO public
USING (is_active = true AND deleted_at IS NULL);
