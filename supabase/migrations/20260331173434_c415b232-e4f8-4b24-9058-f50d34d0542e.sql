CREATE OR REPLACE FUNCTION public.get_public_billing_config()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _result jsonb := '{}'::jsonb;
  _row record;
BEGIN
  FOR _row IN
    SELECT key, value FROM owner_settings
    WHERE key IN (
      'pix_key_master', 'pix_receiver_name', 'pix_bank',
      'homepage_basic_price', 'homepage_pro_price',
      'homepage_basic_description', 'homepage_pro_description',
      'free_trial_enabled', 'require_payment_before_create',
      'homepage_cta_text', 'trial_days'
    )
  LOOP
    -- Strip surrounding quotes from text values
    IF jsonb_typeof(_row.value) = 'string' THEN
      _result := _result || jsonb_build_object(_row.key, trim(both '"' from _row.value::text));
    ELSE
      _result := _result || jsonb_build_object(_row.key, _row.value);
    END IF;
  END LOOP;

  -- Map legacy keys for backward compat
  _result := _result || jsonb_build_object(
    'pix_key', _result->>'pix_key_master',
    'receiver_name', _result->>'pix_receiver_name',
    'bank', _result->>'pix_bank'
  );

  RETURN _result;
END;
$$;