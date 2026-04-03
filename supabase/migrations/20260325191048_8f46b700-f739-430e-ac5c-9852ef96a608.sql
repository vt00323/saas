INSERT INTO integrations (barbershop_id, type, config, status)
SELECT 
  pi.barbershop_id,
  'mercado_pago',
  jsonb_build_object(
    'access_token', pi.access_token,
    'public_key', COALESCE(pi.public_key, '')
  ),
  'active'
FROM payment_integrations pi
WHERE pi.status = 'connected'
  AND pi.access_token IS NOT NULL
  AND pi.access_token != ''
  AND NOT EXISTS (
    SELECT 1 FROM integrations i 
    WHERE i.barbershop_id = pi.barbershop_id 
    AND i.type = 'mercado_pago'
  );