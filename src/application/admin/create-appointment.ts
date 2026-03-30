import { randomUUID } from "node:crypto";

import type { ApplicationContext } from "@/src/application/context";
import { AppError } from "@/src/application/errors";
import { enqueueBookingNotification } from "@/src/application/notifications/enqueue-booking-notification";
import { calculateAvailableSlots } from "@/src/domain/booking/policies";
import {
  dateTimeWithOffset,
  endDateTimeWithOffset,
  ensureDateString,
  ensureTimeString,
} from "@/src/domain/booking/value-objects";

type CreateAdminAppointmentInput = {
  serviceId: string;
  date: string;
  startTime: string;
  customerName: string;
  customerContact: string;
};

export async function createAppointment(
  context: ApplicationContext,
  input: CreateAdminAppointmentInput,
) {
  const date = ensureDateString(input.date);
  const startTime = ensureTimeString(input.startTime);
  const customerName = input.customerName.trim();
  const customerContact = input.customerContact.trim();

  if (!customerName || !customerContact) {
    throw new AppError("VALIDATION_ERROR", "Nombre y contacto son obligatorios.");
  }

  return context.repositories.transactions.runInTransaction(async (repositories) => {
    const service = await repositories.services.findById(input.serviceId);

    if (!service) {
      throw new AppError("NOT_FOUND", "Servicio inexistente.", 404);
    }

    const dayStart = dateTimeWithOffset(date, "00:00", context.config.businessTimeOffset);
    const dayEnd = dateTimeWithOffset(date, "23:59", context.config.businessTimeOffset);
    const [workingHours, appointments, blockedPeriods] = await Promise.all([
      repositories.workingHours.list(),
      repositories.appointments.listBetween(dayStart, dayEnd),
      repositories.blockedPeriods.listBetween(dayStart, dayEnd),
    ]);

    const slots = calculateAvailableSlots({
      date,
      service: { ...service, enabled: true },
      workingHours,
      appointments,
      blockedPeriods,
      now: context.clock(),
      offset: context.config.businessTimeOffset,
      slotIntervalMinutes: context.config.slotIntervalMinutes,
      requireFuture: false,
    });

    if (!slots.some((slot) => slot.startTime === startTime)) {
      throw new AppError("SLOT_UNAVAILABLE", "El horario está ocupado o bloqueado.", 409);
    }

    const now = context.clock().toISOString();
    const appointment = await repositories.appointments.create({
      id: randomUUID(),
      serviceId: service.id,
      customerName,
      customerPhone: customerContact,
      customerEmail: customerContact,
      startsAt: dateTimeWithOffset(date, startTime, context.config.businessTimeOffset),
      endsAt: endDateTimeWithOffset(
        date,
        startTime,
        service.durationMinutes,
        context.config.businessTimeOffset,
      ),
      status: "confirmed",
      source: "admin",
      notificationState: "not_requested",
      createdAt: now,
      updatedAt: now,
    });

    try {
      await enqueueBookingNotification({
        repositories,
        appointment,
        kind: "booking-created",
        now,
        businessName: context.config.businessName,
        supportChannel: context.config.supportChannel,
        service,
      });
      await repositories.appointments.updateNotificationState(appointment.id, "queued");
      appointment.notificationState = "queued";
    } catch {
      await repositories.appointments.updateNotificationState(appointment.id, "failed");
      appointment.notificationState = "failed";
    }

    return appointment;
  });
}
