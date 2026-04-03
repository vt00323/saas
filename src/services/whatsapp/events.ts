import { supabase } from "@/integrations/supabase/client";
import whatsappService from "./whatsappService";

/**
 * Helper: check idempotency flag on appointment before sending.
 * Returns true if the flag is already set (meaning: already processed).
 */
const isAlreadyProcessed = async (
  appointmentId: string | undefined,
  flag: "booking_notified" | "confirmation_sent" | "payment_notified" | "cancellation_notified"
): Promise<boolean> => {
  if (!appointmentId) return false;
  const { data } = await supabase
    .from("appointments")
    .select(flag)
    .eq("id", appointmentId)
    .single();
  return data?.[flag] === true;
};

/**
 * Helper: mark flag on appointment after successful send.
 */
const markProcessed = async (
  appointmentId: string | undefined,
  flag: "booking_notified" | "confirmation_sent" | "payment_notified" | "cancellation_notified"
) => {
  if (!appointmentId) return;
  await supabase
    .from("appointments")
    .update({ [flag]: true } as any)
    .eq("id", appointmentId);
};

/**
 * Log a WhatsApp event for observability.
 */
const logWhatsAppEvent = async (params: {
  appointmentId?: string;
  barbershopId: string;
  type: string;
  payload: Record<string, unknown>;
  status: "pending" | "sent" | "failed";
  errorMessage?: string;
}) => {
  try {
    await supabase.from("whatsapp_events" as any).insert({
      appointment_id: params.appointmentId || null,
      barbershop_id: params.barbershopId,
      type: params.type,
      payload: params.payload,
      status: params.status,
      error_message: params.errorMessage || null,
    });
  } catch (e) {
    console.error("[WhatsApp Event] Failed to log event:", e);
  }
};

/**
 * Retry wrapper for WhatsApp calls (max 2 attempts).
 */
const withRetry = async <T>(fn: () => Promise<T>, retries = 2): Promise<T> => {
  for (let i = 0; i < retries; i++) {
    try {
      return await fn();
    } catch (err) {
      if (i === retries - 1) throw err;
      // Retry attempt
    }
  }
  throw new Error("Unreachable");
};

/**
 * Fired when a new booking is created.
 * Notifies the barber via WhatsApp (fire-and-forget).
 */
export const onBookingCreated = async (params: {
  barberId: string;
  clientName: string;
  serviceName: string;
  appointmentDate: string;
  appointmentTime: string;
  appointmentId?: string;
}) => {
  try {
    if (await isAlreadyProcessed(params.appointmentId, "booking_notified")) {
      // Already notified — skip
      return;
    }

    await whatsappService.notifyBarber({
      appointmentId: params.appointmentId,
      barberId: params.barberId,
      clientName: params.clientName,
      serviceName: params.serviceName,
      appointmentDate: params.appointmentDate,
      appointmentTime: params.appointmentTime,
    });

    await markProcessed(params.appointmentId, "booking_notified");
  } catch (err) {
    console.error("[WhatsApp Event] onBookingCreated error:", err);
  }
};

/**
 * Fired when a booking is manually confirmed by the barber/admin.
 */
export const onBookingConfirmed = async (appointmentId: string) => {
  try {
    if (await isAlreadyProcessed(appointmentId, "confirmation_sent")) {
      // Already sent — skip
      return { success: true, results: null, skipped: true };
    }

    const result = await whatsappService.sendConfirmation(appointmentId);

    await markProcessed(appointmentId, "confirmation_sent");
    return result;
  } catch (err) {
    console.error("[WhatsApp Event] onBookingConfirmed error:", err);
    return { success: false, results: null };
  }
};

/**
 * Fired when a payment is approved.
 */
export const onPaymentApproved = async (appointmentId: string) => {
  try {
    if (await isAlreadyProcessed(appointmentId, "payment_notified")) {
      // Already notified — skip
      return { success: true, results: null, skipped: true };
    }

    const result = await whatsappService.sendConfirmation(appointmentId);

    await markProcessed(appointmentId, "payment_notified");
    return result;
  } catch (err) {
    console.error("[WhatsApp Event] onPaymentApproved error:", err);
    return { success: false, results: null };
  }
};

/**
 * Fired when a client cancels an appointment.
 * Validates barber-tenant relationship, logs event, sends with retry + idempotency.
 */
export const onBookingCancelled = async (params: {
  barbershopId: string;
  barberId: string;
  clientName: string;
  serviceName: string;
  appointmentDate: string;
  appointmentTime: string;
  appointmentId?: string;
}) => {
  const eventPayload = { ...params };

  try {
    // 1. Idempotency check
    if (params.appointmentId && await isAlreadyProcessed(params.appointmentId, "cancellation_notified")) {
      // Already notified — skip
      return;
    }

    // 2. Validate barber belongs to barbershop
    const { data: barber } = await supabase
      .from("barbers")
      .select("id")
      .eq("id", params.barberId)
      .eq("barbershop_id", params.barbershopId)
      .single();

    if (!barber) {
      console.error("[WhatsApp Event] onBookingCancelled – barber does not belong to barbershop");
      await logWhatsAppEvent({
        appointmentId: params.appointmentId,
        barbershopId: params.barbershopId,
        type: "cancellation",
        payload: eventPayload,
        status: "failed",
        errorMessage: "barber_tenant_mismatch",
      });
      return;
    }

    // 3. Log pending event
    await logWhatsAppEvent({
      appointmentId: params.appointmentId,
      barbershopId: params.barbershopId,
      type: "cancellation",
      payload: eventPayload,
      status: "pending",
    });

    // 4. Send with retry
    await withRetry(async () => {
      await supabase.functions.invoke("whatsapp-evolution", {
        body: {
          action: "notify-barber",
          barberId: params.barberId,
          clientName: params.clientName,
          serviceName: params.serviceName,
          appointmentDate: params.appointmentDate,
          appointmentTime: params.appointmentTime,
          barbershop_id: params.barbershopId,
          appointmentId: params.appointmentId,
        },
      });
    });

    // 5. Mark idempotency + log success
    await markProcessed(params.appointmentId, "cancellation_notified");
    await logWhatsAppEvent({
      appointmentId: params.appointmentId,
      barbershopId: params.barbershopId,
      type: "cancellation",
      payload: eventPayload,
      status: "sent",
    });

    // Cancellation notification sent successfully
  } catch (err) {
    console.error("[WhatsApp Event] onBookingCancelled error:", err);
    await logWhatsAppEvent({
      appointmentId: params.appointmentId,
      barbershopId: params.barbershopId,
      type: "cancellation",
      payload: eventPayload,
      status: "failed",
      errorMessage: String(err),
    });
  }
};
