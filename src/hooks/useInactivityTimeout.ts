/**
 * SECURITY LAYER 2: Session inactivity timeout
 * Logs out user after 15 minutes of inactivity.
 * Shows a warning 2 minutes before expiration.
 */
import { useEffect, useRef, useCallback, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/hooks/use-toast";

const INACTIVITY_TIMEOUT = 15 * 60 * 1000; // 15 minutes
const WARNING_BEFORE = 2 * 60 * 1000; // 2 minutes before
const ACTIVITY_EVENTS = ["mousedown", "keydown", "scroll", "touchstart", "mousemove"];

export const useInactivityTimeout = () => {
  const { user, signOut } = useAuth();
  const { toast } = useToast();
  const timeoutRef = useRef<number | null>(null);
  const warningRef = useRef<number | null>(null);
  const [warningVisible, setWarningVisible] = useState(false);

  const clearTimers = useCallback(() => {
    if (timeoutRef.current) window.clearTimeout(timeoutRef.current);
    if (warningRef.current) window.clearTimeout(warningRef.current);
    timeoutRef.current = null;
    warningRef.current = null;
    setWarningVisible(false);
  }, []);

  const handleLogout = useCallback(async () => {
    clearTimers();
    if (!user) return;

    // Log the inactivity event
    try {
      await supabase.from("security_logs").insert({
        user_id: user.id,
        action: "inactivity_logout",
        resource: "session",
        status: "success",
        metadata: { reason: "15_min_inactivity" },
      });
    } catch {
      // Best effort logging
    }

    toast({
      title: "Sessão expirada",
      description: "Você foi desconectado por inatividade.",
      variant: "destructive",
    });

    await signOut();
  }, [user, signOut, toast, clearTimers]);

  const resetTimer = useCallback(() => {
    clearTimers();
    if (!user) return;

    // Set warning timer (13 minutes)
    warningRef.current = window.setTimeout(() => {
      setWarningVisible(true);
      toast({
        title: "⚠️ Sessão expirando",
        description: "Sua sessão expirará em 2 minutos por inatividade. Mova o mouse para continuar.",
      });
    }, INACTIVITY_TIMEOUT - WARNING_BEFORE);

    // Set logout timer (15 minutes)
    timeoutRef.current = window.setTimeout(() => {
      void handleLogout();
    }, INACTIVITY_TIMEOUT);
  }, [user, handleLogout, clearTimers, toast]);

  useEffect(() => {
    if (!user) {
      clearTimers();
      return;
    }

    resetTimer();

    const onActivity = () => {
      resetTimer();
    };

    for (const event of ACTIVITY_EVENTS) {
      document.addEventListener(event, onActivity, { passive: true });
    }

    return () => {
      clearTimers();
      for (const event of ACTIVITY_EVENTS) {
        document.removeEventListener(event, onActivity);
      }
    };
  }, [user, resetTimer, clearTimers]);

  return { warningVisible };
};
