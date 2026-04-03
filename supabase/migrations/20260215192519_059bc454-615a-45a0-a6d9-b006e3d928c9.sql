
ALTER TABLE public.blocked_times
ADD COLUMN IF NOT EXISTS name text DEFAULT '',
ADD COLUMN IF NOT EXISTS end_date date;

-- Backfill end_date with blocked_date for existing rows
UPDATE public.blocked_times SET end_date = blocked_date WHERE end_date IS NULL;
