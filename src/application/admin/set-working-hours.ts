import { randomUUID } from "node:crypto";

import type { ApplicationContext } from "@/src/application/context";
import { AppError } from "@/src/application/errors";
import type { DayOfWeek } from "@/src/domain/booking/value-objects";

type WorkingHoursInput = {
  id?: string;
  dayOfWeek: DayOfWeek;
  startTime: string;
  endTime: string;
  enabled: boolean;
};

export async function setWorkingHours(
  context: ApplicationContext,
  items: WorkingHoursInput[],
) {
  if (items.length === 0) {
    throw new AppError("VALIDATION_ERROR", "Necesitás al menos un horario laboral.");
  }

  for (const item of items) {
    if (item.enabled && item.startTime >= item.endTime) {
      throw new AppError(
        "VALIDATION_ERROR",
        `Rango inválido para ${item.dayOfWeek}: el inicio tiene que ser menor al fin.`,
      );
    }
  }

  return context.repositories.workingHours.replace(
    items.map((item) => ({
      id: item.id ?? `wh-${item.dayOfWeek}-${randomUUID()}`,
      dayOfWeek: item.dayOfWeek,
      startTime: item.startTime,
      endTime: item.endTime,
      enabled: item.enabled,
    })),
  );
}
