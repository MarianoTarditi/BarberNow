import type { ApplicationContext } from "@/src/application/context";
import { AppError } from "@/src/application/errors";
import { calculateAvailableSlots } from "@/src/domain/booking/policies";
import { dateTimeWithOffset, ensureDateString } from "@/src/domain/booking/value-objects";

type GetDayAvailabilityInput = {
  serviceId: string;
  date: string;
};

export async function getDayAvailability(
  context: ApplicationContext,
  input: GetDayAvailabilityInput,
) {
  const date = ensureDateString(input.date);
  const service = await context.repositories.services.findById(input.serviceId);

  if (!service || !service.enabled) {
    throw new AppError("NOT_FOUND", "Servicio no disponible.", 404);
  }

  const dayStart = dateTimeWithOffset(date, "00:00", context.config.businessTimeOffset);
  const dayEnd = dateTimeWithOffset(date, "23:59", context.config.businessTimeOffset);
  const [workingHours, appointments, blockedPeriods] = await Promise.all([
    context.repositories.workingHours.list(),
    context.repositories.appointments.listBetween(dayStart, dayEnd),
    context.repositories.blockedPeriods.listBetween(dayStart, dayEnd),
  ]);

  return {
    date,
    timezone: context.config.timezone,
    service,
    slots: calculateAvailableSlots({
      date,
      service,
      workingHours,
      appointments,
      blockedPeriods,
      now: context.clock(),
      offset: context.config.businessTimeOffset,
      slotIntervalMinutes: context.config.slotIntervalMinutes,
    }),
  };
}
