
CREATE TABLE public.notification_settings (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  notification_type TEXT NOT NULL UNIQUE,
  enabled BOOLEAN NOT NULL DEFAULT false,
  template TEXT,
  hours_before INTEGER DEFAULT 1,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.notification_settings ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins can manage notification settings"
ON public.notification_settings FOR ALL
USING (public.has_role(auth.uid(), 'admin'::public.app_role));

CREATE TABLE public.notification_logs (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  notification_type TEXT NOT NULL,
  recipient_phone TEXT NOT NULL,
  recipient_name TEXT,
  message TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending',
  error_message TEXT,
  appointment_id UUID REFERENCES public.appointments(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.notification_logs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins can view notification logs"
ON public.notification_logs FOR SELECT
USING (public.has_role(auth.uid(), 'admin'::public.app_role));

CREATE POLICY "Allow insert from edge functions"
ON public.notification_logs FOR INSERT
WITH CHECK (true);

INSERT INTO public.notification_settings (notification_type, enabled, template, hours_before) VALUES
('appointment_confirmation', false, 'Olá {nome}! Seu agendamento na {barbearia} foi confirmado para {data} às {hora}. Serviço: {servico} com {barbeiro}.', null),
('appointment_reminder', false, 'Olá {nome}! Lembrete: você tem um agendamento amanhã, {data} às {hora} na {barbearia}. Serviço: {servico} com {barbeiro}.', 24),
('appointment_cancellation', false, 'Olá {nome}! Seu agendamento do dia {data} às {hora} na {barbearia} foi cancelado.', null),
('custom_message', false, null, null);

CREATE TRIGGER update_notification_settings_updated_at
BEFORE UPDATE ON public.notification_settings
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();
