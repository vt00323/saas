
ALTER TABLE public.services
ADD COLUMN IF NOT EXISTS photo_url text,
ADD COLUMN IF NOT EXISTS display_order integer,
ADD COLUMN IF NOT EXISTS available_for_all boolean NOT NULL DEFAULT true,
ADD COLUMN IF NOT EXISTS weekly_prices jsonb;
