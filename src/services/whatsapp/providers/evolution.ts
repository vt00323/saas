import { supabase } from "@/integrations/supabase/client";
import type { WhatsAppProvider, SendMessageParams, NotifyBarberParams } from "../types";

const invoke = async (action: string, params: Record<string, unknown> = {}) => {
  const res = await supabase.functions.invoke("whatsapp-evolution", {
    body: { action, ...params },
  });
  if (res.error) throw new Error(res.error.message);
  return res.data;
};

export const evolutionProvider: WhatsAppProvider = {
  sendText: async (params: SendMessageParams) => {
    const data = await invoke("send-text", {
      phone: params.phone,
      message: params.message,
      recipientName: params.recipientName,
      notificationType: params.notificationType || "custom_message",
      appointmentId: params.appointmentId,
      barbershop_id: params.barbershop_id,
    });
    return { success: true, data };
  },

  notifyBarber: async (params: NotifyBarberParams) => {
    const data = await invoke("notify-barber", {
      appointmentId: params.appointmentId,
      barberId: params.barberId,
      clientName: params.clientName,
      serviceName: params.serviceName,
      appointmentDate: params.appointmentDate,
      appointmentTime: params.appointmentTime,
      barbershop_id: params.barbershop_id,
    });
    return {
      success: data?.success ?? false,
      reason: data?.reason,
      data,
    };
  },

  sendConfirmation: async (appointmentId: string) => {
    const data = await invoke("send-confirmation", { appointmentId });
    return { success: true, results: data?.results };
  },

  getStatus: async () => {
    const data = await invoke("get-status");
    return { connected: data?.connected ?? false, state: data?.state ?? "unknown" };
  },

  getQrCode: async () => {
    const data = await invoke("get-qrcode");
    return { connected: data?.connected ?? false, image: data?.image ?? null };
  },
};
