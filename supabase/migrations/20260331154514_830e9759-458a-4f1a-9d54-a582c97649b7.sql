-- Fix blocked_times cross-tenant leak
DROP POLICY IF EXISTS "Authenticated users can view blocked times" ON public.blocked_times;
CREATE POLICY "Members can view blocked times"
ON public.blocked_times FOR SELECT
TO authenticated
USING (barbershop_id IN (SELECT public.get_user_barbershop_ids(auth.uid())));

-- Add missing gallery-photos UPDATE policy
CREATE POLICY "Admins can update gallery photos"
ON storage.objects FOR UPDATE
USING (
  bucket_id = 'gallery-photos'
  AND is_barbershop_admin(auth.uid(), ((storage.foldername(name))[1])::uuid)
);