
-- 1. owner_settings.value: text → jsonb
ALTER TABLE owner_settings ALTER COLUMN value TYPE jsonb USING 
  CASE 
    WHEN value IS NULL THEN 'null'::jsonb
    WHEN value IN ('true', 'false') THEN value::jsonb
    WHEN value ~ '^\d+$' THEN value::jsonb
    ELSE to_jsonb(value)
  END;

-- 2. owner_logs: adicionar actor_id e severity
ALTER TABLE owner_logs ADD COLUMN IF NOT EXISTS actor_id uuid;
ALTER TABLE owner_logs ADD COLUMN IF NOT EXISTS severity text NOT NULL DEFAULT 'info';
