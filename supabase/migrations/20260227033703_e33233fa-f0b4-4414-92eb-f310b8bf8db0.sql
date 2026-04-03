-- Tabela para armazenar mensagens recebidas via webhook
CREATE TABLE public.whatsapp_messages (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  remote_jid text NOT NULL,
  sender_name text,
  message_text text,
  message_type text NOT NULL DEFAULT 'text',
  media_url text,
  is_from_me boolean NOT NULL DEFAULT false,
  whatsapp_message_id text,
  raw_payload jsonb,
  created_at timestamp with time zone NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.whatsapp_messages ENABLE ROW LEVEL SECURITY;

-- Only admins can view
CREATE POLICY "Admins can view whatsapp messages"
  ON public.whatsapp_messages FOR SELECT
  USING (has_role(auth.uid(), 'admin'::app_role));

-- Service role inserts (from webhook edge function)
CREATE POLICY "Service role can insert whatsapp messages"
  ON public.whatsapp_messages FOR INSERT
  WITH CHECK (true);

-- Index for quick lookups
CREATE INDEX idx_whatsapp_messages_remote_jid ON public.whatsapp_messages(remote_jid);
CREATE INDEX idx_whatsapp_messages_created_at ON public.whatsapp_messages(created_at DESC);
