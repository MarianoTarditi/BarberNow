import type {
  Appointment,
  BlockedPeriod,
  Service,
  WorkingHours,
} from "@/src/domain/booking/entities";
import type { BookingSlot } from "@/src/domain/booking/value-objects";
import {
  addMinutes,
  dateTimeWithOffset,
  endDateTimeWithOffset,
  formatSlotLabel,
  getDayOfWeek,
  isFutureDateTime,
  overlaps,
  timeToMinutes,
} from "@/src/domain/booking/value-objects";

type AvailabilityInput = {
  date: string;
  service: Service;
  workingHours: WorkingHours[];
  appointments: Appointment[];
  blockedPeriods: BlockedPeriod[];
  now: Date;
  offset: string;
  slotIntervalMinutes: number;
  excludeAppointmentId?: string;
  requireFuture?: boolean;
};

function getWindowsForDate(
  date: string,
  workingHours: WorkingHours[],
  offset: string,
): WorkingHours[] {
  const dayOfWeek = getDayOfWeek(date, offset);

  return workingHours.filter(
    (item) => item.dayOfWeek === dayOfWeek && item.enabled,
  );
}

export function isTimeRangeInsideWorkingHours(args: {
  date: string;
  startTime: string;
  endTime: string;
  workingHours: WorkingHours[];
  offset: string;
}): boolean {
  const windows = getWindowsForDate(args.date, args.workingHours, args.offset);
  const start = timeToMinutes(args.startTime);
  const end = timeToMinutes(args.endTime);

  return windows.some((window) => {
    const windowStart = timeToMinutes(window.startTime);
    const windowEnd = timeToMinutes(window.endTime);

    return start >= windowStart && end <= windowEnd;
  });
}

export function hasAppointmentConflict(args: {
  startsAt: string;
  endsAt: string;
  appointments: Appointment[];
  excludeAppointmentId?: string;
}): boolean {
  return args.appointments.some((appointment) => {
    if (appointment.status !== "confirmed") {
      return false;
    }

    if (args.excludeAppointmentId && appointment.id === args.excludeAppointmentId) {
      return false;
    }

    return overlaps(
      args.startsAt,
      args.endsAt,
      appointment.startsAt,
      appointment.endsAt,
    );
  });
}

export function hasBlockedConflict(args: {
  startsAt: string;
  endsAt: string;
  blockedPeriods: BlockedPeriod[];
}): boolean {
  return args.blockedPeriods.some((block) =>
    overlaps(args.startsAt, args.endsAt, block.startsAt, block.endsAt),
  );
}

export function calculateAvailableSlots(input: AvailabilityInput): BookingSlot[] {
  if (!input.service.enabled) {
    return [];
  }

  const windows = getWindowsForDate(input.date, input.workingHours, input.offset);

  if (windows.length === 0) {
    return [];
  }

  const slots: BookingSlot[] = [];
  const slotStepMinutes = input.service.durationMinutes;

  for (const window of windows) {
    const windowStart = timeToMinutes(window.startTime);
    const windowEnd = timeToMinutes(window.endTime);

    for (
      let cursor = windowStart;
      cursor + input.service.durationMinutes <= windowEnd;
      cursor += slotStepMinutes
    ) {
      const startTime = addMinutes("00:00", cursor);
      const endTime = addMinutes(startTime, input.service.durationMinutes);
      const startsAt = dateTimeWithOffset(input.date, startTime, input.offset);
      const endsAt = endDateTimeWithOffset(
        input.date,
        startTime,
        input.service.durationMinutes,
        input.offset,
      );

      const requireFuture = input.requireFuture ?? true;
      const isFuture = isFutureDateTime(startsAt, input.now);
      const blocked = hasBlockedConflict({
        startsAt,
        endsAt,
        blockedPeriods: input.blockedPeriods,
      });
      const occupied = hasAppointmentConflict({
        startsAt,
        endsAt,
        appointments: input.appointments,
        excludeAppointmentId: input.excludeAppointmentId,
      });

      if ((requireFuture && !isFuture) || blocked || occupied) {
        continue;
      }

      slots.push({
        startsAt,
        endsAt,
        startTime,
        endTime,
        label: formatSlotLabel(startTime, endTime),
      });
    }
  }

  return slots;
}
