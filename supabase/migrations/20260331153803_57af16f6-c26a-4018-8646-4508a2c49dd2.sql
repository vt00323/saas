-- Fix product-photos policies to scope by barbershop
DROP POLICY IF EXISTS "Admins can upload product photos" ON storage.objects;
DROP POLICY IF EXISTS "Admins can update product photos" ON storage.objects;
DROP POLICY IF EXISTS "Admins can delete product photos" ON storage.objects;

CREATE POLICY "Admins can upload product photos"
ON storage.objects FOR INSERT
WITH CHECK (
  bucket_id = 'product-photos'
  AND is_barbershop_admin(auth.uid(), ((storage.foldername(name))[1])::uuid)
);

CREATE POLICY "Admins can update product photos"
ON storage.objects FOR UPDATE
USING (
  bucket_id = 'product-photos'
  AND is_barbershop_admin(auth.uid(), ((storage.foldername(name))[1])::uuid)
);

CREATE POLICY "Admins can delete product photos"
ON storage.objects FOR DELETE
USING (
  bucket_id = 'product-photos'
  AND is_barbershop_admin(auth.uid(), ((storage.foldername(name))[1])::uuid)
);

-- Fix gallery-photos policies to scope by barbershop
DROP POLICY IF EXISTS "Admins can upload gallery photos" ON storage.objects;
DROP POLICY IF EXISTS "Admins can delete gallery photos" ON storage.objects;

CREATE POLICY "Admins can upload gallery photos"
ON storage.objects FOR INSERT
WITH CHECK (
  bucket_id = 'gallery-photos'
  AND is_barbershop_admin(auth.uid(), ((storage.foldername(name))[1])::uuid)
);

CREATE POLICY "Admins can delete gallery photos"
ON storage.objects FOR DELETE
USING (
  bucket_id = 'gallery-photos'
  AND is_barbershop_admin(auth.uid(), ((storage.foldername(name))[1])::uuid)
);