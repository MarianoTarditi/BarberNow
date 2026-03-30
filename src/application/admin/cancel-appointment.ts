import type { ApplicationContext } from "@/src/application/context";
import { AppError } from "@/src/application/errors";
import { enqueueBookingNotification } from "@/src/application/notifications/enqueue-booking-notification";

export async function cancelAppointment(
  context: ApplicationContext,
  appointmentId: string,
) {
  return context.repositories.transactions.runInTransaction(async (repositories) => {
    const appointment = await repositories.appointments.findById(appointmentId);

    if (!appointment) {
      throw new AppError("NOT_FOUND", "Turno inexistente.", 404);
    }

    const cancelled = await repositories.appointments.cancel(
      appointmentId,
      context.clock().toISOString(),
    );
    const service = await repositories.services.findById(cancelled.serviceId);

    try {
      const now = context.clock().toISOString();
      await enqueueBookingNotification({
        repositories,
        appointment: cancelled,
        kind: "booking-cancelled",
        now,
        businessName: context.config.businessName,
        supportChannel: context.config.supportChannel,
        service,
      });
      await repositories.appointments.updateNotificationState(cancelled.id, "queued");
      cancelled.notificationState = "queued";
    } catch {
      await repositories.appointments.updateNotificationState(cancelled.id, "failed");
      cancelled.notificationState = "failed";
    }

    return cancelled;
  });
}
