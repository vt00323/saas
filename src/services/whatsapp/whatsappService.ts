import config from "./config";
import type { WhatsAppProvider, SendMessageParams, NotifyBarberParams, ConnectionStatus, QrCodeData } from "./types";
import { mockProvider } from "./providers/mock";
import { evolutionProvider } from "./providers/evolution";

const providers: Record<string, WhatsAppProvider> = {
  mock: mockProvider,
  evolution: evolutionProvider,
};

const getProvider = (): WhatsAppProvider => {
  return providers[config.provider] || evolutionProvider;
};

export const whatsappService = {
  getProviderName: () => config.provider,

  sendText: (params: SendMessageParams) => getProvider().sendText(params),

  notifyBarber: (params: NotifyBarberParams) => getProvider().notifyBarber(params),

  sendConfirmation: (appointmentId: string) => getProvider().sendConfirmation(appointmentId),

  getStatus: (): Promise<ConnectionStatus> => getProvider().getStatus(),

  getQrCode: (): Promise<QrCodeData> => getProvider().getQrCode(),
};

export default whatsappService;
