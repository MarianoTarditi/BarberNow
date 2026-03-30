import { buildBookingNotificationPayload } from "@/src/application/notifications/booking-notification-payload";
import type { Appointment, Service } from "@/src/domain/booking/entities";
import type { RepositoryCollection } from "@/src/domain/booking/repositories";
import { createQueuedNotificationJob } from "@/src/application/notifications/process-notification-jobs";

type EnqueueBookingNotificationInput = {
  repositories: RepositoryCollection;
  appointment: Appointment;
  kind: "booking-created" | "booking-rescheduled" | "booking-cancelled";
  now: string;
  businessName: string;
  supportChannel: string;
  service?: Pick<Service, "name" | "description" | "durationMinutes" | "referencePrice"> | null;
};

export async function enqueueBookingNotification({
  repositories,
  appointment,
  kind,
  now,
  businessName,
  supportChannel,
  service,
}: EnqueueBookingNotificationInput) {
  const recipient = appointment.customerEmail;

  if (!recipient) {
    throw new Error("NOTIFICATION_RECIPIENT_REQUIRED");
  }

  return repositories.notifications.enqueue(
    createQueuedNotificationJob({
      appointmentId: appointment.id,
      recipient,
      kind,
      payload: buildBookingNotificationPayload({
        appointment,
        kind,
        businessName,
        supportChannel,
        service,
      }),
      now,
    }),
  );
}
