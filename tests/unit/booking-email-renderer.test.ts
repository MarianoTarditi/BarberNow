import { describe, expect, it } from "vitest";

import type { NotificationJob } from "@/src/domain/booking/entities";
import {
  buildNotificationEmailBody,
  buildNotificationEmailHtml,
  buildNotificationEmailMessage,
} from "@/src/infrastructure/notifications/booking-email-renderer";

const job: NotificationJob = {
  id: "job-1",
  appointmentId: "appt-1",
  recipient: "cliente@mail.com",
  kind: "booking-created",
  payload: {
    appointmentId: "appt-1",
    customerName: "Mariano",
    customerPhone: "+54 9 2474 40-3379",
    customerEmail: "cliente@mail.com",
    startsAt: "2026-03-27T11:20:00-03:00",
    endsAt: "2026-03-27T11:40:00-03:00",
    kind: "booking-created",
    businessName: "BarberNow",
    supportChannel: "WhatsApp",
    serviceName: "Barba express",
    serviceDescription: "Perfilado rápido y prolijo para mantenimiento semanal.",
    serviceDurationMinutes: 20,
    serviceReferencePrice: 9000,
  },
  status: "queued",
  attempts: 0,
  nextAttemptAt: "2026-03-27T11:00:00-03:00",
  leasedAt: null,
  leasedUntil: null,
  leasedBy: null,
  processedAt: null,
  lastError: null,
  createdAt: "2026-03-27T10:00:00-03:00",
  updatedAt: "2026-03-27T10:00:00-03:00",
};

describe("booking email renderer", () => {
  it("builds a multipart email with text and html alternatives", () => {
    const message = buildNotificationEmailMessage(job, {
      from: "no-reply@barbernow.local",
      timezone: "America/Argentina/Buenos_Aires",
      supportUrl: "https://wa.me/5491122334455",
      boundary: "boundary-test",
    });

    expect(message).toContain('Content-Type: multipart/alternative; boundary="boundary-test"');
    expect(message).toContain("--boundary-test");
    expect(message).toContain("Content-Type: text/plain; charset=UTF-8");
    expect(message).toContain("Content-Type: text/html; charset=UTF-8");
    expect(message).toContain("https://wa.me/5491122334455");
  });

  it("renders a branded html body with CTA when support url is configured", () => {
    const html = buildNotificationEmailHtml(job, {
      timezone: "America/Argentina/Buenos_Aires",
      supportUrl: "https://wa.me/5491122334455",
    });

    expect(html).toContain("BarberNow");
    expect(html).toContain("Tu turno está listo.");
    expect(html).toContain("Contactar por WhatsApp");
    expect(html).toContain('href="https://wa.me/5491122334455"');
  });

  it("keeps the plain text fallback complete and omits CTA when no support url exists", () => {
    const body = buildNotificationEmailBody(job, {
      timezone: "America/Argentina/Buenos_Aires",
    });
    const html = buildNotificationEmailHtml(job, {
      timezone: "America/Argentina/Buenos_Aires",
    });

    expect(body).toContain("Negocio: BarberNow");
    expect(body).not.toContain("Link de soporte:");
    expect(html).not.toContain("Contactar por WhatsApp");
  });
});
