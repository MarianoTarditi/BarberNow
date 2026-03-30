import { randomUUID } from "node:crypto";

import { ZodError } from "zod";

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
import {
  publicBookingPayloadSchema,
  type PublicBookingPayloadInput,
} from "@/src/domain/booking/public-booking-validation";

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
  input: PublicBookingPayloadInput,
) {
  let validated: PublicBookingPayloadInput;

  try {
    validated = publicBookingPayloadSchema.parse(input);
  } catch (error) {
    if (error instanceof ZodError) {
      throw new AppError("VALIDATION_ERROR", "Payload inválido.", 400, {
        validation: error.flatten(),
      });
    }

    throw error;
  }

  const date = ensureDateString(validated.date);
  const startTime = ensureTimeString(validated.startTime);
  const customerName = validated.customerName.trim();
  const customerPhone = validated.customerPhone.trim();
  const customerEmail = validated.customerEmail.trim().toLowerCase();

  try {
    return await context.repositories.transactions.runInTransaction(async (repositories) => {
      const service = await repositories.services.findById(validated.serviceId);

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
        customerPhone,
        customerEmail,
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
        status: "sent" | "pending";
        message: string;
      } = {
        status: "pending",
        message: `Tu turno quedó tomado. La confirmación por ${context.config.supportChannel} está pendiente de envío.`,
      };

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
        notification = {
          status: "sent",
          message: "Turno confirmado. Te vamos a enviar los detalles del turno en unos instantes.",
        };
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
