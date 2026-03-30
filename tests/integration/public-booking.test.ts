import { describe, expect, it } from "vitest";

import { cancelAppointment } from "@/src/application/admin/cancel-appointment";
import { createAppointment } from "@/src/application/admin/create-appointment";
import { createBlock } from "@/src/application/admin/create-block";
import { rescheduleAppointment } from "@/src/application/admin/reschedule-appointment";
import { createPublicBooking } from "@/src/application/booking/create-public-booking";
import { getFakeNotificationDeliveries } from "@/src/infrastructure/notifications/smtp-gateway";
import { createTestContext } from "@/tests/helpers/create-test-context";

describe("public booking integration", () => {
  it("creates a booking successfully", async () => {
    const context = createTestContext();

    const result = await createPublicBooking(context, {
      serviceId: "svc-corte-clasico",
      date: "2026-03-27",
      startTime: "09:00",
      customerName: "Juan Pérez",
      customerPhone: "+54 11 1234-5678",
      customerEmail: "juan@mail.com",
      observations: "",
    });

    expect(result.appointment.status).toBe("confirmed");
    expect(result.notification.status).toBe("sent");
    expect(result.appointment.customerPhone).toBe("+54 11 1234-5678");
    expect(result.appointment.customerEmail).toBe("juan@mail.com");

    const deliveries = getFakeNotificationDeliveries();
    expect(deliveries).toHaveLength(1);
    expect(deliveries[0]?.job.payload).toMatchObject({
      businessName: "BarberNow",
      supportChannel: "email",
      serviceName: "Corte clásico",
      serviceDurationMinutes: 30,
      serviceReferencePrice: 12000,
    });
  });

  it("rejects a concurrent collision on the same slot", async () => {
    const context = createTestContext();

    await createPublicBooking(context, {
      serviceId: "svc-corte-clasico",
      date: "2026-03-27",
      startTime: "09:00",
      customerName: "Juan Pérez",
      customerPhone: "+54 11 1234-5678",
      customerEmail: "juan@mail.com",
      observations: "",
    });

    await expect(
      createPublicBooking(context, {
        serviceId: "svc-corte-clasico",
        date: "2026-03-27",
        startTime: "09:00",
        customerName: "Ana Gómez",
        customerPhone: "+54 11 2222-3333",
        customerEmail: "ana@mail.com",
      observations: "",
      }),
    ).rejects.toMatchObject({
      code: "SLOT_UNAVAILABLE",
      statusCode: 409,
    });
  });

  it("keeps the booking valid even if notification enqueue fails", async () => {
    const context = createTestContext();
    context.repositories.notifications.enqueue = async () => {
      throw new Error("SMTP_DOWN");
    };

    const result = await createPublicBooking(context, {
      serviceId: "svc-corte-clasico",
      date: "2026-03-27",
      startTime: "09:00",
      customerName: "Juan Pérez",
      customerPhone: "+54 11 1234-5678",
      customerEmail: "juan@mail.com",
      observations: "",
    });

    expect(result.appointment.status).toBe("confirmed");
    expect(result.notification.status).toBe("pending");
  });

  it("requires phone and email separately", async () => {
    const context = createTestContext();

    await expect(
      createPublicBooking(context, {
        serviceId: "svc-corte-clasico",
        date: "2026-03-27",
        startTime: "09:00",
        customerName: "Juan Pérez",
        customerPhone: "",
        customerEmail: "juan@mail.com",
      observations: "",
      }),
    ).rejects.toMatchObject({
      code: "VALIDATION_ERROR",
    });

    await expect(
      createPublicBooking(context, {
        serviceId: "svc-corte-clasico",
        date: "2026-03-27",
        startTime: "09:00",
        customerName: "Juan Pérez",
        customerPhone: "+54 11 1234-5678",
        customerEmail: "mail-invalido",
      observations: "",
      }),
    ).rejects.toMatchObject({
      code: "VALIDATION_ERROR",
    });
  });

  it("prevents rescheduling into blocked or occupied slots", async () => {
    const context = createTestContext();

    const first = await createAppointment(context, {
      serviceId: "svc-corte-clasico",
      date: "2026-03-27",
      startTime: "10:00",
      customerName: "Cliente Uno",
      customerContact: "uno@mail.com",
    });
    await createAppointment(context, {
      serviceId: "svc-corte-clasico",
      date: "2026-03-27",
      startTime: "11:00",
      customerName: "Cliente Dos",
      customerContact: "dos@mail.com",
    });
    await createBlock(context, {
      date: "2026-03-27",
      startTime: "13:00",
      endTime: "14:00",
      reason: "Pausa",
    });

    await expect(
      rescheduleAppointment(context, {
        appointmentId: first.id,
        date: "2026-03-27",
        startTime: "11:00",
      }),
    ).rejects.toMatchObject({ code: "SLOT_UNAVAILABLE" });

    await expect(
      rescheduleAppointment(context, {
        appointmentId: first.id,
        date: "2026-03-27",
        startTime: "13:00",
      }),
    ).rejects.toMatchObject({ code: "SLOT_UNAVAILABLE" });
  });

  it("can cancel an appointment and free the slot", async () => {
    const context = createTestContext();
    const appointment = await createAppointment(context, {
      serviceId: "svc-corte-clasico",
      date: "2026-03-27",
      startTime: "10:00",
      customerName: "Cliente Uno",
      customerContact: "uno@mail.com",
    });

    await cancelAppointment(context, appointment.id);

    const result = await createPublicBooking(context, {
      serviceId: "svc-corte-clasico",
      date: "2026-03-27",
      startTime: "10:00",
      customerName: "Nuevo Cliente",
      customerPhone: "+54 11 4444-5555",
      customerEmail: "nuevo@mail.com",
      observations: "",
    });

    expect(result.appointment.status).toBe("confirmed");
  });
});
