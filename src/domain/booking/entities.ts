import type { DayOfWeek } from "@/src/domain/booking/value-objects";

export type AppointmentStatus = "confirmed" | "cancelled";
export type NotificationState = "not_requested" | "queued" | "failed" | "sent";
export type AppointmentSource = "public" | "admin";
export type AdminRole = "owner";

export type Service = {
  id: string;
  name: string;
  description: string;
  durationMinutes: number;
  referencePrice: number;
  enabled: boolean;
};

export type WorkingHours = {
  id: string;
  dayOfWeek: DayOfWeek;
  startTime: string;
  endTime: string;
  enabled: boolean;
};

export type BlockedPeriod = {
  id: string;
  startsAt: string;
  endsAt: string;
  reason: string;
  createdAt: string;
};

export type Appointment = {
  id: string;
  serviceId: string;
  customerName: string;
  customerPhone: string;
  customerEmail: string;
  startsAt: string;
  endsAt: string;
  status: AppointmentStatus;
  source: AppointmentSource;
  notificationState: NotificationState;
  createdAt: string;
  updatedAt: string;
};

export type AdminUser = {
  id: string;
  email: string;
  passwordHash: string;
  role: AdminRole;
  createdAt: string;
  updatedAt: string;
};

export type AdminSession = {
  id: string;
  userId: string;
  sessionTokenHash: string;
  createdAt: string;
  expiresAt: string;
  lastSeenAt: string;
};

export type AdminPasswordResetToken = {
  id: string;
  userId: string;
  tokenHash: string;
  createdAt: string;
  expiresAt: string;
  usedAt: string | null;
};

export type NotificationJobKind =
  | "booking-created"
  | "booking-rescheduled"
  | "booking-cancelled";

export type NotificationJobStatus = "queued" | "processing" | "sent" | "failed";

export type NotificationJob = {
  id: string;
  appointmentId: string;
  recipient: string;
  kind: NotificationJobKind;
  payload: Record<string, unknown>;
  status: NotificationJobStatus;
  attempts: number;
  nextAttemptAt: string;
  leasedAt: string | null;
  leasedUntil: string | null;
  leasedBy: string | null;
  processedAt: string | null;
  lastError: string | null;
  createdAt: string;
  updatedAt: string;
};
