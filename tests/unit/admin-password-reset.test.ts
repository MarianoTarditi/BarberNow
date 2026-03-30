import { describe, expect, it } from "vitest";

import { confirmAdminPasswordReset } from "@/src/application/auth/confirm-admin-password-reset";
import { getAdminSession } from "@/src/application/auth/get-admin-session";
import { loginAdmin } from "@/src/application/auth/login-admin";
import { requestAdminPasswordReset } from "@/src/application/auth/request-admin-password-reset";
import { getFakePasswordResetDeliveries } from "@/src/infrastructure/notifications/smtp-gateway";
import { createTestContext } from "@/tests/helpers/create-test-context";

describe("admin password reset", () => {
  it("sends a reset email when the admin exists", async () => {
    const context = createTestContext();

    const result = await requestAdminPasswordReset(context, {
      email: "zurdotarditi@gmail.com",
    });

    expect(result.message).toContain("Si el email existe");

    const deliveries = getFakePasswordResetDeliveries();
    expect(deliveries).toHaveLength(1);
    expect(deliveries[0]?.recipient).toBe("zurdotarditi@gmail.com");
    expect(deliveries[0]?.resetUrl).toContain("/admin/reset-password/");
  });

  it("does not enumerate unknown emails", async () => {
    const context = createTestContext();

    const result = await requestAdminPasswordReset(context, {
      email: "no-existe@barbernow.local",
    });

    expect(result.message).toContain("Si el email existe");
    expect(getFakePasswordResetDeliveries()).toHaveLength(0);
  });

  it("changes the password and invalidates active sessions", async () => {
    const context = createTestContext();
    const session = await loginAdmin(context, {
      email: "zurdotarditi@gmail.com",
      password: "BarberNow123!",
    });

    await requestAdminPasswordReset(context, {
      email: "zurdotarditi@gmail.com",
    });
    const delivery = getFakePasswordResetDeliveries()[0];
    const token = new URL(delivery!.resetUrl).pathname.split("/").at(-1)!;

    await confirmAdminPasswordReset(context, {
      token,
      password: "NuevaClave123!",
    });

    await expect(
      loginAdmin(context, {
        email: "zurdotarditi@gmail.com",
        password: "BarberNow123!",
      }),
    ).rejects.toMatchObject({ code: "UNAUTHORIZED" });

    await expect(getAdminSession(context, session.sessionToken)).rejects.toMatchObject({
      code: "UNAUTHORIZED",
    });

    const renewed = await loginAdmin(context, {
      email: "zurdotarditi@gmail.com",
      password: "NuevaClave123!",
    });

    expect(renewed.user.email).toBe("zurdotarditi@gmail.com");
  });

  it("keeps the admin signed in longer when remember me is enabled", async () => {
    const context = createTestContext();

    const remembered = await loginAdmin(context, {
      email: "zurdotarditi@gmail.com",
      password: "BarberNow123!",
      rememberMe: true,
    });

    const defaultSession = await loginAdmin(context, {
      email: "zurdotarditi@gmail.com",
      password: "BarberNow123!",
    });

    const rememberedExpiresAt = new Date(remembered.session.expiresAt).getTime();
    const defaultExpiresAt = new Date(defaultSession.session.expiresAt).getTime();

    expect(remembered.sessionTtlHours).toBe(24 * 30);
    expect(defaultSession.sessionTtlHours).toBe(12);
    expect(rememberedExpiresAt - defaultExpiresAt).toBeGreaterThan(24 * 60 * 60 * 1000 * 20);
  });
});
