export interface SendMessageParams {
  phone: string;
  message: string;
  recipientName?: string;
  notificationType?: string;
  appointmentId?: string;
  barbershop_id?: string;
}

export interface NotifyBarberParams {
  appointmentId?: string;
  barberId: string;
  clientName: string;
  serviceName: string;
  appointmentDate: string;
  appointmentTime: string;
  barbershop_id?: string;
}

export interface ConnectionStatus {
  connected: boolean;
  state: string;
}

export interface QrCodeData {
  connected: boolean;
  image: string | null;
}

export interface WhatsAppProvider {
  sendText: (params: SendMessageParams) => Promise<{ success: boolean; data?: unknown }>;
  notifyBarber: (params: NotifyBarberParams) => Promise<{ success: boolean; reason?: string; data?: unknown }>;
  sendConfirmation: (appointmentId: string) => Promise<{ success: boolean; results?: unknown }>;
  getStatus: () => Promise<ConnectionStatus>;
  getQrCode: () => Promise<QrCodeData>;
}

export type ProviderType = "mock" | "evolution";
