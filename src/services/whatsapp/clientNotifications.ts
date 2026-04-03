import { supabase } from "@/integrations/supabase/client";
import whatsappService from "./whatsappService";

/**
 * Send notification to client via WhatsApp when appointment is confirmed.
 * Fire-and-forget — errors are logged but never block the flow.
 */
export const notifyClientConfirmed = async (params: {
  appointmentId: string;
  barbershopId: string;
  clientPhone: string | null;
  clientName: string;
  serviceName: string;
  barberName: string;
  appointmentDate: string;
  appointmentTime: string;
}) => {
  const formattedDate = new Date(params.appointmentDate + "T12:00:00").toLocaleDateString("pt-BR");
  const time = params.appointmentTime.slice(0, 5);
  const message = `✅ Seu agendamento foi confirmado! ${params.serviceName} em ${formattedDate} às ${time} com ${params.barberName}.`;

  // WhatsApp
  if (params.clientPhone) {
    try {
      await whatsappService.sendText({
        phone: params.clientPhone.replace(/\D/g, ""),
        message,
        recipientName: params.clientName,
        notificationType: "appointment_confirmed",
        appointmentId: params.appointmentId,
        barbershop_id: params.barbershopId,
      });
      await logNotification(params, "appointment_confirmed", message, "sent");
    } catch (err) {
      await logNotification(params, "appointment_confirmed", message, "failed", String(err));
    }
  }

  // Mark confirmation_sent
  try {
    await supabase.from("appointments").update({ confirmation_sent: true } as any).eq("id", params.appointmentId);
  } catch {}
};

/**
 * Send notification to client via WhatsApp when appointment is rejected.
 */
export const notifyClientRejected = async (params: {
  appointmentId: string;
  barbershopId: string;
  clientPhone: string | null;
  clientName: string;
  serviceName: string;
  barberName: string;
  appointmentDate: string;
  appointmentTime: string;
  reason?: string;
}) => {
  const formattedDate = new Date(params.appointmentDate + "T12:00:00").toLocaleDateString("pt-BR");
  const time = params.appointmentTime.slice(0, 5);
  const reasonText = params.reason ? ` Motivo: ${params.reason}.` : "";
  const message = `❌ Seu agendamento de ${params.serviceName} em ${formattedDate} às ${time} foi recusado.${reasonText} Entre em contato para reagendar.`;

  if (params.clientPhone) {
    try {
      await whatsappService.sendText({
        phone: params.clientPhone.replace(/\D/g, ""),
        message,
        recipientName: params.clientName,
        notificationType: "appointment_rejected",
        appointmentId: params.appointmentId,
        barbershop_id: params.barbershopId,
      });
      await logNotification(params, "appointment_rejected", message, "sent");
    } catch (err) {
      await logNotification(params, "appointment_rejected", message, "failed", String(err));
    }
  }

  // Mark cancellation_notified
  try {
    await supabase.from("appointments").update({ cancellation_notified: true } as any).eq("id", params.appointmentId);
  } catch {}
};

/**
 * Send notification to client via WhatsApp when appointment is cancelled.
 */
export const notifyClientCancelled = async (params: {
  appointmentId: string;
  barbershopId: string;
  clientPhone: string | null;
  clientName: string;
  serviceName: string;
  appointmentDate: string;
  appointmentTime: string;
  reason?: string;
}) => {
  // Check idempotency
  try {
    const { data } = await supabase
      .from("appointments")
      .select("cancellation_notified")
      .eq("id", params.appointmentId)
      .single();
    if (data?.cancellation_notified) return;
  } catch {}

  const formattedDate = new Date(params.appointmentDate + "T12:00:00").toLocaleDateString("pt-BR");
  const time = params.appointmentTime.slice(0, 5);
  const reasonText = params.reason ? ` ${params.reason}` : "";
  const message = `Seu agendamento de ${params.serviceName} em ${formattedDate} às ${time} foi cancelado.${reasonText}`;

  if (params.clientPhone) {
    try {
      await whatsappService.sendText({
        phone: params.clientPhone.replace(/\D/g, ""),
        message,
        recipientName: params.clientName,
        notificationType: "appointment_cancelled",
        appointmentId: params.appointmentId,
        barbershop_id: params.barbershopId,
      });
      await logNotification(params, "appointment_cancelled", message, "sent");
    } catch (err) {
      await logNotification(params, "appointment_cancelled", message, "failed", String(err));
    }
  }

  // Mark cancellation_notified
  try {
    await supabase.from("appointments").update({ cancellation_notified: true } as any).eq("id", params.appointmentId);
  } catch {}
};

/**
 * Send notification to client via WhatsApp when appointment is created.
 */
export const notifyClientBookingCreated = async (params: {
  appointmentId: string;
  barbershopId: string;
  clientPhone: string | null;
  clientName: string;
  serviceName: string;
  barberName: string;
  appointmentDate: string;
  appointmentTime: string;
}) => {
  const formattedDate = new Date(params.appointmentDate + "T12:00:00").toLocaleDateString("pt-BR");
  const time = params.appointmentTime.slice(0, 5);
  const message = `Agendamento solicitado! ✅ ${params.serviceName} em ${formattedDate} às ${time} com ${params.barberName}. Aguarde a confirmação.`;

  if (params.clientPhone) {
    try {
      await whatsappService.sendText({
        phone: params.clientPhone.replace(/\D/g, ""),
        message,
        recipientName: params.clientName,
        notificationType: "booking_created_client",
        appointmentId: params.appointmentId,
        barbershop_id: params.barbershopId,
      });
      await logNotification(params, "booking_created_client", message, "sent");
    } catch (err) {
      await logNotification(params, "booking_created_client", message, "failed", String(err));
    }
  }
};

/** Helper to log notifications */
async function logNotification(
  params: { appointmentId: string; barbershopId: string; clientPhone: string | null; clientName: string },
  type: string,
  message: string,
  status: string,
  errorMessage?: string
) {
  try {
    await supabase.from("notification_logs").insert({
      appointment_id: params.appointmentId,
      barbershop_id: params.barbershopId,
      notification_type: type,
      recipient_phone: params.clientPhone || "unknown",
      recipient_name: params.clientName,
      message,
      status,
      error_message: errorMessage || null,
    });
  } catch {}
}
