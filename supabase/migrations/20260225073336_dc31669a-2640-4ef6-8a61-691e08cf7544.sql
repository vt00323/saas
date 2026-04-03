
-- Step 1: Add 'owner' to app_role enum (must be committed alone)
ALTER TYPE public.app_role ADD VALUE IF NOT EXISTS 'owner';
