import type { ApplicationContext } from "@/src/application/context";
import { AppError } from "@/src/application/errors";
import { enqueueBookingNotification } from "@/src/application/notifications/enqueue-booking-notification";
import { calculateAvailableSlots } from "@/src/domain/booking/policies";
import {
  dateTimeWithOffset,
  ensureDateString,
  ensureTimeString,
} from "@/src/domain/booking/value-objects";

type RescheduleAppointmentInput = {
  appointmentId: string;
  date: string;
  startTime: string;
};

export async function rescheduleAppointment(
  context: ApplicationContext,
  input: RescheduleAppointmentInput,
) {
  const date = ensureDateString(input.date);
  const startTime = ensureTimeString(input.startTime);

  return context.repositories.transactions.runInTransaction(async (repositories) => {
    const appointment = await repositories.appointments.findById(input.appointmentId);

    if (!appointment || appointment.status === "cancelled") {
      throw new AppError("NOT_FOUND", "Turno inexistente.", 404);
    }

    const service = await repositories.services.findById(appointment.serviceId);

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
      excludeAppointmentId: appointment.id,
      requireFuture: false,
    });

    const selectedSlot = slots.find((slot) => slot.startTime === startTime);

    if (!selectedSlot) {
      throw new AppError(
        "SLOT_UNAVAILABLE",
        "No podés mover el turno a un horario ocupado o bloqueado.",
        409,
      );
    }

    const updatedAppointment = await repositories.appointments.reschedule(
      appointment.id,
      selectedSlot.startsAt,
      selectedSlot.endsAt,
    );

    try {
      const now = context.clock().toISOString();
      await enqueueBookingNotification({
        repositories,
        appointment: updatedAppointment,
        kind: "booking-rescheduled",
        now,
        businessName: context.config.businessName,
        supportChannel: context.config.supportChannel,
        service,
      });
      await repositories.appointments.updateNotificationState(
        updatedAppointment.id,
        "queued",
      );
      updatedAppointment.notificationState = "queued";
    } catch {
      await repositories.appointments.updateNotificationState(
        updatedAppointment.id,
        "failed",
      );
      updatedAppointment.notificationState = "failed";
    }

    return updatedAppointment;
  });
}
