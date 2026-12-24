import { MessageCircle } from "lucide-react";

const WhatsAppButton = () => {
  const number = (import.meta.env.VITE_WHATSAPP_NUMBER as string | undefined)?.replace(/\D/g, "");
  if (!number) return null;

  return (
    <a
      href={`https://wa.me/${number}`}
      target="_blank"
      rel="noopener noreferrer"
      className="fixed bottom-6 right-6 z-50 w-12 h-12 rounded-sm flex items-center justify-center shadow-lg transition-transform hover:scale-105 bg-primary text-primary-foreground"
      aria-label="Falar pelo WhatsApp"
    >
      <MessageCircle size={20} />
    </a>
  );
};

export default WhatsAppButton;
