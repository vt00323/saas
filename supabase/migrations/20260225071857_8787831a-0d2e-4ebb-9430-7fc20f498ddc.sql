-- Restringir insert de activity_logs para autenticados
DROP POLICY "Authenticated can insert activity logs via trigger" ON activity_logs;
CREATE POLICY "Authenticated can insert activity logs"
  ON activity_logs FOR INSERT
  WITH CHECK (auth.uid() IS NOT NULL);

-- Restringir insert de notification_logs para autenticados (edge functions usam service_role que bypassa RLS)
DROP POLICY "Allow insert from edge functions" ON notification_logs;
CREATE POLICY "Allow insert from authenticated or service role"
  ON notification_logs FOR INSERT
  WITH CHECK (auth.uid() IS NOT NULL);