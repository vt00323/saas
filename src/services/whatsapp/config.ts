import type { ProviderType } from "./types";

export interface WhatsAppConfig {
  provider: ProviderType;
}

const config: WhatsAppConfig = {
  provider: (import.meta.env.VITE_WHATSAPP_PROVIDER as ProviderType) || "evolution",
};

export default config;
