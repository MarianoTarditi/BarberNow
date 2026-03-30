import type { Appointment, NotificationJob, Service } from "@/src/domain/booking/entities";

export type BookingNotificationPayload = {
  appointmentId: string;
  customerName: string;
  customerPhone: string;
  customerEmail: string;
  startsAt: string;
  endsAt: string;
  kind: NotificationJob["kind"];
  businessName: string;
  supportChannel: string;
  serviceName?: string;
  serviceDescription?: string;
  serviceDurationMinutes?: number;
  serviceReferencePrice?: number;
};

type BuildBookingNotificationPayloadInput = {
  appointment: Appointment;
  kind: NotificationJob["kind"];
  businessName: string;
  supportChannel: string;
  service?: Pick<Service, "name" | "description" | "durationMinutes" | "referencePrice"> | null;
};

export function buildBookingNotificationPayload({
  appointment,
  kind,
  businessName,
  supportChannel,
  service,
}: BuildBookingNotificationPayloadInput): BookingNotificationPayload {
  return {
    appointmentId: appointment.id,
    customerName: appointment.customerName,
    customerPhone: appointment.customerPhone,
    customerEmail: appointment.customerEmail,
    startsAt: appointment.startsAt,
    endsAt: appointment.endsAt,
    kind,
    businessName,
    supportChannel,
    serviceName: service?.name,
    serviceDescription: service?.description,
    serviceDurationMinutes: service?.durationMinutes,
    serviceReferencePrice: service?.referencePrice,
  };
}
