
-- Update notification_logs default provider from legacy 'uazapi' to 'evolution'
ALTER TABLE public.notification_logs ALTER COLUMN provider SET DEFAULT 'evolution';
