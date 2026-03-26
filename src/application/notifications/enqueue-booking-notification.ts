import { randomUUID } from "node:crypto";

import type { Appointment } from "@/src/domain/booking/entities";
import type { RepositoryCollection } from "@/src/domain/booking/repositories";

type EnqueueBookingNotificationInput = {
  repositories: RepositoryCollection;
  appointment: Appointment;
  kind: "booking-created" | "booking-rescheduled" | "booking-cancelled";
};

export async function enqueueBookingNotification({
  repositories,
  appointment,
  kind,
}: EnqueueBookingNotificationInput) {
  const now = new Date().toISOString();

  return repositories.notifications.enqueue({
    id: randomUUID(),
    appointmentId: appointment.id,
    recipient: appointment.customerContact,
    kind,
    payload: {
      appointmentId: appointment.id,
      customerName: appointment.customerName,
      customerContact: appointment.customerContact,
      startsAt: appointment.startsAt,
      endsAt: appointment.endsAt,
      kind,
    },
    status: "pending",
    attempts: 0,
    lastError: null,
    createdAt: now,
    updatedAt: now,
  });
}
