import { describe, expect, it } from "vitest";

import { createPasswordHash } from "@/src/application/auth/password-hash";
import { getAdminSession } from "@/src/application/auth/get-admin-session";
import { loginAdmin } from "@/src/application/auth/login-admin";
import { logoutAdmin } from "@/src/application/auth/logout-admin";
import { createPublicBooking } from "@/src/application/booking/create-public-booking";
import { processNotificationJobs } from "@/src/application/notifications/process-notification-jobs";
import { createTestContext } from "@/tests/helpers/create-test-context";

describe("auth and notification worker integration", () => {
  it("supports login and logout lifecycle for admin sessions", async () => {
    const context = createTestContext();
    await context.repositories.adminUsers.upsert({
      id: "admin-owner",
      email: "zurdotarditi@gmail.com",
      passwordHash: createPasswordHash("admin1234"),
      role: "owner",
      createdAt: context.clock().toISOString(),
      updatedAt: context.clock().toISOString(),
    });
    const logged = await loginAdmin(context, {
      email: "zurdotarditi@gmail.com",
      password: "admin1234",
    });

    const session = await getAdminSession(context, logged.sessionToken);
    expect(session.user.email).toBe("zurdotarditi@gmail.com");

    await logoutAdmin(context, logged.sessionToken);

    await expect(getAdminSession(context, logged.sessionToken)).rejects.toMatchObject({
      code: "UNAUTHORIZED",
      statusCode: 401,
    });
  });

  it("rejects invalid admin credentials", async () => {
    const context = createTestContext();
    await context.repositories.adminUsers.upsert({
      id: "admin-owner",
      email: "zurdotarditi@gmail.com",
      passwordHash: createPasswordHash("admin1234"),
      role: "owner",
      createdAt: context.clock().toISOString(),
      updatedAt: context.clock().toISOString(),
    });

    await expect(
      loginAdmin(context, {
        email: "zurdotarditi@gmail.com",
        password: "incorrecta",
      }),
    ).rejects.toMatchObject({
      code: "UNAUTHORIZED",
      statusCode: 401,
    });
  });

  it("processes queued notifications and marks appointment as sent", async () => {
    const context = createTestContext();
    let now = new Date("2026-03-26T09:00:00-03:00");
    context.clock = () => new Date(now);

    // Fuerza fallback: el envío inline falla y queda job encolado para el worker.
    context.notificationGateway.send = async () => {
      throw new Error("smtp down inline");
    };

    const booking = await createPublicBooking(context, {
      serviceId: "svc-corte-clasico",
      date: "2026-03-27",
      startTime: "09:00",
      customerName: "Juan Pérez",
      customerPhone: "+54 11 1234-5678",
      customerEmail: "juan@mail.com",
      observations: "",
    });

    expect(booking.notification.status).toBe("pending");

    context.notificationGateway.send = async () => {
      return;
    };

    now = new Date(now.getTime() + 2 * 60 * 1000);

    const result = await processNotificationJobs(context, {
      workerId: "worker-test",
      limit: 10,
    });

    expect(result.claimed).toBe(1);
    expect(result.sent).toBe(1);
    const appointment = await context.repositories.appointments.findById(booking.appointment.id);
    expect(appointment?.notificationState).toBe("sent");
  });

  it("retries and then fails notifications when SMTP keeps failing", async () => {
    const context = createTestContext();
    let now = new Date("2026-03-26T09:00:00-03:00");
    context.clock = () => new Date(now);
    context.notificationGateway.send = async () => {
      throw new Error("smtp down");
    };

    const booking = await createPublicBooking(context, {
      serviceId: "svc-corte-clasico",
      date: "2026-03-27",
      startTime: "09:00",
      customerName: "Fallo SMTP",
      customerPhone: "+54 11 9999-0000",
      customerEmail: "falla@mail.com",
      observations: "",
    });

    expect(booking.notification.status).toBe("pending");

    now = new Date(now.getTime() + 2 * 60 * 1000);
    const first = await processNotificationJobs(context, { workerId: "worker-a" });
    expect(first.retried).toBe(1);
    expect(first.failed).toBe(0);

    now = new Date(now.getTime() + 2 * 60 * 1000);
    const second = await processNotificationJobs(context, { workerId: "worker-a" });
    expect(second.retried).toBe(0);
    expect(second.failed).toBe(1);

    const appointment = await context.repositories.appointments.findById(booking.appointment.id);
    expect(appointment?.notificationState).toBe("failed");
  });
});
