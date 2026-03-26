import type { ApplicationContext } from "@/src/application/context";
import { ensureDateString } from "@/src/domain/booking/value-objects";

export async function listAppointments(context: ApplicationContext, date: string) {
  const safeDate = ensureDateString(date);

  const [appointments, services, workingHours, blockedPeriods] = await Promise.all([
    context.repositories.appointments.listByDate(safeDate),
    context.repositories.services.listAll(),
    context.repositories.workingHours.list(),
    context.repositories.blockedPeriods.listBetween(
      `${safeDate}T00:00:00${context.config.businessTimeOffset}`,
      `${safeDate}T23:59:59${context.config.businessTimeOffset}`,
    ),
  ]);

  return {
    date: safeDate,
    timezone: context.config.timezone,
    appointments,
    services,
    workingHours,
    blockedPeriods,
  };
}
