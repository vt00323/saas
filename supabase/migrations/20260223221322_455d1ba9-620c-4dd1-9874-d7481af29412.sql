
-- Add photo_url to products table
ALTER TABLE public.products ADD COLUMN IF NOT EXISTS photo_url text;

-- Add client_email to pedidos table
ALTER TABLE public.pedidos ADD COLUMN IF NOT EXISTS client_email text;
