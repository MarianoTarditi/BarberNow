export const DAY_OF_WEEK = [
  "sunday",
  "monday",
  "tuesday",
  "wednesday",
  "thursday",
  "friday",
  "saturday",
] as const;

export type DayOfWeek = (typeof DAY_OF_WEEK)[number];
export type ISODateString = `${number}-${number}-${number}`;
export type TimeString = `${number}:${number}`;

export type BookingSlot = {
  startsAt: string;
  endsAt: string;
  startTime: TimeString;
  endTime: TimeString;
  label: string;
};

const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;
const TIME_REGEX = /^\d{2}:\d{2}$/;

export function ensureDateString(value: string, label = "date"): ISODateString {
  if (!DATE_REGEX.test(value)) {
    throw new Error(`Invalid ${label}. Expected YYYY-MM-DD.`);
  }

  return value as ISODateString;
}

export function ensureTimeString(value: string, label = "time"): TimeString {
  if (!TIME_REGEX.test(value)) {
    throw new Error(`Invalid ${label}. Expected HH:MM.`);
  }

  return value as TimeString;
}

export function timeToMinutes(time: string): number {
  const safeTime = ensureTimeString(time);
  const [hours, minutes] = safeTime.split(":").map(Number);

  return hours * 60 + minutes;
}

export function minutesToTimeString(minutes: number): TimeString {
  const normalizedHours = Math.floor(minutes / 60)
    .toString()
    .padStart(2, "0");
  const normalizedMinutes = (minutes % 60).toString().padStart(2, "0");

  return `${normalizedHours}:${normalizedMinutes}` as TimeString;
}

export function addMinutes(time: string, amount: number): TimeString {
  return minutesToTimeString(timeToMinutes(time) + amount);
}

export function dateTimeWithOffset(
  date: string,
  time: string,
  offset = "-03:00",
): string {
  return `${ensureDateString(date)}T${ensureTimeString(time)}:00${offset}`;
}

export function endDateTimeWithOffset(
  date: string,
  startTime: string,
  durationMinutes: number,
  offset = "-03:00",
): string {
  return dateTimeWithOffset(date, addMinutes(startTime, durationMinutes), offset);
}

export function getDayOfWeek(date: string, offset = "-03:00"): DayOfWeek {
  const safeDate = ensureDateString(date);
  const dateValue = new Date(`${safeDate}T00:00:00${offset}`);

  return DAY_OF_WEEK[dateValue.getUTCDay()];
}

export function overlaps(
  leftStart: string,
  leftEnd: string,
  rightStart: string,
  rightEnd: string,
): boolean {
  return (
    new Date(leftStart).getTime() < new Date(rightEnd).getTime() &&
    new Date(rightStart).getTime() < new Date(leftEnd).getTime()
  );
}

export function isFutureDateTime(value: string, now: Date): boolean {
  return new Date(value).getTime() > now.getTime();
}

export function formatCurrency(amount: number): string {
  return new Intl.NumberFormat("es-AR", {
    style: "currency",
    currency: "ARS",
    maximumFractionDigits: 0,
  }).format(amount);
}

export function formatSlotLabel(startTime: string, endTime: string): string {
  return `${startTime} - ${endTime}`;
}
