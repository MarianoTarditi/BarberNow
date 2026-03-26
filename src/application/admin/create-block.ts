import { randomUUID } from "node:crypto";

import type { ApplicationContext } from "@/src/application/context";
import { AppError } from "@/src/application/errors";
import {
  hasAppointmentConflict,
  isTimeRangeInsideWorkingHours,
} from "@/src/domain/booking/policies";
import {
  dateTimeWithOffset,
  ensureDateString,
  ensureTimeString,
} from "@/src/domain/booking/value-objects";

type CreateBlockInput = {
  date: string;
  startTime: string;
  endTime: string;
  reason: string;
};

export async function createBlock(
  context: ApplicationContext,
  input: CreateBlockInput,
) {
  const date = ensureDateString(input.date);
  const startTime = ensureTimeString(input.startTime);
  const endTime = ensureTimeString(input.endTime);

  if (startTime >= endTime) {
    throw new AppError(
      "VALIDATION_ERROR",
      "El bloqueo necesita una hora de fin posterior a la de inicio.",
    );
  }

  const startsAt = dateTimeWithOffset(date, startTime, context.config.businessTimeOffset);
  const endsAt = dateTimeWithOffset(date, endTime, context.config.businessTimeOffset);
  const workingHours = await context.repositories.workingHours.list();

  if (
    !isTimeRangeInsideWorkingHours({
      date,
      startTime,
      endTime,
      workingHours,
      offset: context.config.businessTimeOffset,
    })
  ) {
    throw new AppError(
      "VALIDATION_ERROR",
      "El bloqueo tiene que caer dentro del horario laboral configurado.",
    );
  }

  const appointments = await context.repositories.appointments.listBetween(startsAt, endsAt);

  if (
    hasAppointmentConflict({
      startsAt,
      endsAt,
      appointments,
    })
  ) {
    throw new AppError(
      "CONFLICT",
      "No podés bloquear un rango que ya tiene un turno confirmado.",
      409,
    );
  }

  return context.repositories.blockedPeriods.create({
    id: randomUUID(),
    startsAt,
    endsAt,
    reason: input.reason.trim() || "Bloqueo manual",
    createdAt: context.clock().toISOString(),
  });
}
