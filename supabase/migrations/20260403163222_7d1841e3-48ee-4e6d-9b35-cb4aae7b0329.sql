
-- Drop the overly permissive update policy
DROP POLICY IF EXISTS "Users can update own profile safe fields" ON public.profiles;

-- Create a restricted policy: users can only update safe columns
-- We use a BEFORE UPDATE trigger (already exists) as primary defense,
-- but also restrict via GRANT to be thorough
REVOKE UPDATE ON public.profiles FROM authenticated;
GRANT UPDATE (full_name, phone, birth_date, last_login_at) ON public.profiles TO authenticated;

-- Recreate the update policy scoped to own row
CREATE POLICY "Users can update own profile safe fields"
ON public.profiles FOR UPDATE
TO authenticated
USING (auth.uid() = user_id)
WITH CHECK (auth.uid() = user_id);

-- Owner retains full update via their existing policy
