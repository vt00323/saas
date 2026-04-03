
-- Storage bucket for gallery photos
INSERT INTO storage.buckets (id, name, public) VALUES ('gallery-photos', 'gallery-photos', true);

CREATE POLICY "Anyone can view gallery photos" ON storage.objects FOR SELECT USING (bucket_id = 'gallery-photos');
CREATE POLICY "Admins can upload gallery photos" ON storage.objects FOR INSERT WITH CHECK (bucket_id = 'gallery-photos' AND public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Admins can delete gallery photos" ON storage.objects FOR DELETE USING (bucket_id = 'gallery-photos' AND public.has_role(auth.uid(), 'admin'));

-- Gallery photos table
CREATE TABLE public.gallery_photos (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  barbershop_id UUID REFERENCES public.barbershops(id),
  photo_url TEXT NOT NULL,
  caption TEXT,
  barber_id UUID REFERENCES public.barbers(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.gallery_photos ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can view gallery photos" ON public.gallery_photos FOR SELECT USING (true);
CREATE POLICY "Admins can insert gallery photos" ON public.gallery_photos FOR INSERT WITH CHECK (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Admins can delete gallery photos" ON public.gallery_photos FOR DELETE USING (public.has_role(auth.uid(), 'admin'));
