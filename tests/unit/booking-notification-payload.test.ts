import { describe, expect, it } from "vitest";

import { buildBookingNotificationPayload } from "@/src/application/notifications/booking-notification-payload";
import type { Appointment, NotificationJob, Service } from "@/src/domain/booking/entities";
import { buildNotificationEmailBody } from "@/src/infrastructure/notifications/booking-email-renderer";

const appointment: Appointment = {
  id: "appt-1",
  serviceId: "svc-corte-clasico",
  customerName: "Juan Pérez",
  customerPhone: "+54 11 1234-5678",
  customerEmail: "juan@mail.com",
  startsAt: "2026-03-27T09:00:00-03:00",
  endsAt: "2026-03-27T09:30:00-03:00",
  status: "confirmed",
  source: "public",
  notificationState: "queued",
  createdAt: "2026-03-26T08:00:00-03:00",
  updatedAt: "2026-03-26T08:00:00-03:00",
};

const service: Service = {
  id: "svc-corte-clasico",
  name: "Corte clásico",
  description: "Corte prolijo con terminación.",
  durationMinutes: 30,
  referencePrice: 12000,
  enabled: true,
};

describe("booking notification payload", () => {
  it("builds an enriched payload with service and business details", () => {
    expect(
      buildBookingNotificationPayload({
        appointment,
        kind: "booking-created",
        businessName: "BarberNow",
        supportChannel: "email",
        service,
      }),
    ).toMatchObject({
      appointmentId: "appt-1",
      customerName: "Juan Pérez",
      customerPhone: "+54 11 1234-5678",
      customerEmail: "juan@mail.com",
      businessName: "BarberNow",
      supportChannel: "email",
      serviceName: "Corte clásico",
      serviceDescription: "Corte prolijo con terminación.",
      serviceDurationMinutes: 30,
      serviceReferencePrice: 12000,
    });
  });

  it("renders a readable plain text body with graceful fallbacks", () => {
    const payload = buildBookingNotificationPayload({
      appointment,
      kind: "booking-created",
      businessName: "BarberNow",
      supportChannel: "WhatsApp",
      service: null,
    });

    const job: NotificationJob = {
      id: "job-1",
      appointmentId: appointment.id,
      recipient: appointment.customerEmail,
      kind: "booking-created",
      payload,
      status: "queued",
      attempts: 0,
      nextAttemptAt: "2026-03-26T08:00:00-03:00",
      leasedAt: null,
      leasedUntil: null,
      leasedBy: null,
      processedAt: null,
      lastError: null,
      createdAt: "2026-03-26T08:00:00-03:00",
      updatedAt: "2026-03-26T08:00:00-03:00",
    };

    const body = buildNotificationEmailBody(job, {
      timezone: "America/Argentina/Buenos_Aires",
    });

    expect(body).toContain("Negocio: BarberNow");
    expect(body).toContain("Servicio: no disponible");
    expect(body).toContain("Duración estimada: no disponible");
    expect(body).toContain("Canal de soporte: WhatsApp");
  });
});
