import type { WhatsAppProvider, SendMessageParams, NotifyBarberParams } from "../types";

export const mockProvider: WhatsAppProvider = {
  sendText: async (params: SendMessageParams) => {
    console.log("[MockWhatsApp] sendText →", params.phone, params.message);
    return { success: true, data: { mock: true } };
  },

  notifyBarber: async (params: NotifyBarberParams) => {
    console.log("[MockWhatsApp] notifyBarber →", params.barberId, params.clientName);
    return { success: true, data: { mock: true } };
  },

  sendConfirmation: async (appointmentId: string) => {
    console.log("[MockWhatsApp] sendConfirmation →", appointmentId);
    return { success: true, results: { confirmation: { sent: true, mock: true } } };
  },

  getStatus: async () => {
    console.log("[MockWhatsApp] getStatus");
    return { connected: true, state: "mock_connected" };
  },

  getQrCode: async () => {
    console.log("[MockWhatsApp] getQrCode");
    return { connected: true, image: null };
  },
};
