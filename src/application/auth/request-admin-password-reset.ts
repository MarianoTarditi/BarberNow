import { randomUUID } from "node:crypto";

import type { ApplicationContext } from "@/src/application/context";
import { AppError } from "@/src/application/errors";
import { createOpaqueSessionToken, hashOpaqueToken } from "@/src/application/auth/password-hash";

export type RequestAdminPasswordResetInput = {
  email: string;
};

const GENERIC_MESSAGE = "Si el email existe, te enviamos instrucciones para cambiar tu contraseña.";
const RESET_TOKEN_TTL_MS = 30 * 60 * 1000;

export async function requestAdminPasswordReset(
  context: ApplicationContext,
  input: RequestAdminPasswordResetInput,
) {
  const email = input.email.trim().toLowerCase();

  if (!email) {
    throw new AppError("VALIDATION_ERROR", "Necesitás indicar un email válido.", 400);
  }

  const pendingEmail = await context.repositories.transactions.runInTransaction(async (repositories) => {
    await repositories.adminPasswordResetTokens.deleteExpired(context.clock().toISOString());
    const user = await repositories.adminUsers.findByEmail(email);

    if (!user) {
      return null;
    }

    const token = createOpaqueSessionToken();
    const now = context.clock();
    const nowIso = now.toISOString();
    const expiresAt = new Date(now.getTime() + RESET_TOKEN_TTL_MS).toISOString();

    await repositories.adminPasswordResetTokens.deleteByUserId(user.id);
    await repositories.adminPasswordResetTokens.create({
      id: randomUUID(),
      userId: user.id,
      tokenHash: hashOpaqueToken(token),
      createdAt: nowIso,
      expiresAt,
      usedAt: null,
    });

    const resetUrl = new URL(`/admin/reset-password/${encodeURIComponent(token)}`, context.config.appUrl)
      .toString();

    return {
      recipient: user.email,
      resetUrl,
      businessName: context.config.businessName,
    };
  });

  if (pendingEmail) {
    await context.passwordResetMailGateway.send(pendingEmail);
  }

  return {
    message: GENERIC_MESSAGE,
  };
}
