import { useState, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";

export const usePushSubscription = () => {
  const { toast } = useToast();
  const [subscribing, setSubscribing] = useState(false);

  const subscribe = useCallback(async (barberId: string, barbershopId?: string) => {
    setSubscribing(true);
    try {
      // Check if service worker is supported
      if (!('serviceWorker' in navigator) || !('PushManager' in window)) {
        toast({ title: "Não suportado", description: "Este navegador não suporta notificações push.", variant: "destructive" });
        return false;
      }

      // Request notification permission
      const permission = await Notification.requestPermission();
      if (permission !== 'granted') {
        toast({ title: "Permissão negada", description: "Você precisa permitir notificações para receber alertas.", variant: "destructive" });
        return false;
      }

      // Get VAPID public key from edge function
      const { data: vapidData, error: vapidError } = await supabase.functions.invoke("push-notifications", {
        body: { action: "get-vapid-key" },
      });

      if (vapidError || !vapidData?.publicKey) {
        throw new Error("Não foi possível obter chave VAPID");
      }

      // Convert VAPID public key to Uint8Array
      const vapidPublicKey = urlBase64ToUint8Array(vapidData.publicKey);

      // Register service worker
      const registration = await navigator.serviceWorker.register('/sw.js');
      await navigator.serviceWorker.ready;

      // Subscribe to push
      const subscription = await (registration as any).pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: vapidPublicKey,
      });

      const subJson = subscription.toJSON();

      // Save subscription to backend
      const { error: subError } = await supabase.functions.invoke("push-notifications", {
        body: {
          action: "subscribe",
          barberId,
          barbershopId,
          endpoint: subJson.endpoint,
          p256dhKey: subJson.keys?.p256dh,
          authKey: subJson.keys?.auth,
        },
      });

      if (subError) throw subError;

      toast({ title: "Notificações ativadas! 🔔", description: "Você receberá alertas de novos agendamentos." });
      return true;
    } catch (error) {
      console.error("Push subscription error:", error);
      toast({ title: "Erro ao ativar notificações", description: String(error), variant: "destructive" });
      return false;
    } finally {
      setSubscribing(false);
    }
  }, [toast]);

  return { subscribe, subscribing };
};

function urlBase64ToUint8Array(base64String: string): Uint8Array {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; i++) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}
