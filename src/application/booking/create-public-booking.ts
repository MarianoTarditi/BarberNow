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

type CreatePublicBookingInput = {
  serviceId: string;
  date: string;
  startTime: string;
  customerName: string;
  customerContact: string;
};

function mapRepositoryError(error: unknown): never {
  if (error instanceof AppError) {
    throw error;
  }

  const candidate = error as Error;

  if (candidate.message === "SLOT_UNAVAILABLE") {
    throw new AppError(
      "SLOT_UNAVAILABLE",
      "Ese horario ya no está disponible. Elegí otro y seguimos.",
      409,
    );
  }

  throw error;
}

export async function createPublicBooking(
  context: ApplicationContext,
  input: CreatePublicBookingInput,
) {
  const date = ensureDateString(input.date);
  const startTime = ensureTimeString(input.startTime);
  const customerName = input.customerName.trim();
  const customerContact = input.customerContact.trim();

  if (!customerName || !customerContact) {
    throw new AppError("VALIDATION_ERROR", "Nombre y contacto son obligatorios.");
  }

  try {
    return await context.repositories.transactions.runInTransaction(async (repositories) => {
      const service = await repositories.services.findById(input.serviceId);

      if (!service || !service.enabled) {
        throw new AppError("NOT_FOUND", "Servicio no disponible.", 404);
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
        service,
        workingHours,
        appointments,
        blockedPeriods,
        now: context.clock(),
        offset: context.config.businessTimeOffset,
        slotIntervalMinutes: context.config.slotIntervalMinutes,
      });

      const selectedSlot = slots.find((slot) => slot.startTime === startTime);

      if (!selectedSlot) {
        throw new AppError(
          "SLOT_UNAVAILABLE",
          "Ese horario ya no está disponible. Elegí otro y seguimos.",
          409,
        );
      }

      const now = context.clock().toISOString();
      const appointment = await repositories.appointments.create({
        id: randomUUID(),
        serviceId: service.id,
        customerName,
        customerContact,
        startsAt: dateTimeWithOffset(date, startTime, context.config.businessTimeOffset),
        endsAt: endDateTimeWithOffset(
          date,
          startTime,
          service.durationMinutes,
          context.config.businessTimeOffset,
        ),
        status: "confirmed",
        source: "public",
        notificationState: "not_requested",
        createdAt: now,
        updatedAt: now,
      });

      let notification: {
        status: "queued" | "pending";
        message: string;
      } = {
        status: "queued",
        message: `Te vamos a confirmar por ${context.config.supportChannel}.`,
      };

      try {
        await enqueueBookingNotification({
          repositories,
          appointment,
          kind: "booking-created",
        });
        await repositories.appointments.updateNotificationState(appointment.id, "queued");
        appointment.notificationState = "queued";
      } catch {
        await repositories.appointments.updateNotificationState(appointment.id, "failed");
        appointment.notificationState = "failed";
        notification = {
          status: "pending",
          message: "El turno quedó tomado, pero la confirmación quedó pendiente de envío.",
        };
      }

      return {
        appointment,
        notification,
      };
    });
  } catch (error) {
    return mapRepositoryError(error);
  }
}
