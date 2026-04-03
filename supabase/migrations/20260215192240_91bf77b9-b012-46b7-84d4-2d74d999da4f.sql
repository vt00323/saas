
-- Add lunch break columns and allow multiple schedules per barber per day (remove unique constraint)
ALTER TABLE public.work_schedules
  ADD COLUMN lunch_start TIME DEFAULT '12:00',
  ADD COLUMN lunch_end TIME DEFAULT '13:00';

-- Drop the old unique constraint to allow the new approach (one row per barber with all days)
ALTER TABLE public.work_schedules DROP CONSTRAINT IF EXISTS work_schedules_barber_id_day_of_week_key;
