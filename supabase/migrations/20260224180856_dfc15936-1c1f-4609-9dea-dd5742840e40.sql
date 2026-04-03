
-- Adicionar coluna logo_url na tabela barbershops
ALTER TABLE public.barbershops ADD COLUMN logo_url text;

-- Criar bucket de storage para logos
INSERT INTO storage.buckets (id, name, public) VALUES ('barbershop-logos', 'barbershop-logos', true);

-- Política: qualquer pessoa pode ver logos (bucket público)
CREATE POLICY "Anyone can view barbershop logos"
ON storage.objects FOR SELECT
USING (bucket_id = 'barbershop-logos');

-- Política: admins da barbearia podem fazer upload
CREATE POLICY "Barbershop admins can upload logos"
ON storage.objects FOR INSERT
WITH CHECK (
  bucket_id = 'barbershop-logos'
  AND public.is_barbershop_admin(auth.uid(), (storage.foldername(name))[1]::uuid)
);

-- Política: admins da barbearia podem atualizar
CREATE POLICY "Barbershop admins can update logos"
ON storage.objects FOR UPDATE
USING (
  bucket_id = 'barbershop-logos'
  AND public.is_barbershop_admin(auth.uid(), (storage.foldername(name))[1]::uuid)
);

-- Política: admins da barbearia podem deletar
CREATE POLICY "Barbershop admins can delete logos"
ON storage.objects FOR DELETE
USING (
  bucket_id = 'barbershop-logos'
  AND public.is_barbershop_admin(auth.uid(), (storage.foldername(name))[1]::uuid)
);
