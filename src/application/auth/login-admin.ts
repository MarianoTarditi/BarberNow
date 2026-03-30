import { randomUUID } from "node:crypto";

import type { ApplicationContext } from "@/src/application/context";
import { AppError } from "@/src/application/errors";
import {
  createOpaqueSessionToken,
  hashOpaqueToken,
  verifyPasswordHash,
} from "@/src/application/auth/password-hash";

export type LoginAdminInput = {
  email: string;
  password: string;
  rememberMe?: boolean;
};

export async function loginAdmin(context: ApplicationContext, input: LoginAdminInput) {
  const email = input.email.trim().toLowerCase();
  const password = input.password;
  const rememberMe = input.rememberMe ?? false;

  if (!email || !password) {
    throw new AppError("VALIDATION_ERROR", "Email y contraseña son obligatorios.", 400);
  }

  return context.repositories.transactions.runInTransaction(async (repositories) => {
    await repositories.adminSessions.deleteExpired(context.clock().toISOString());
    const user = await repositories.adminUsers.findByEmail(email);

    if (!user || !verifyPasswordHash(password, user.passwordHash)) {
      throw new AppError("UNAUTHORIZED", "Credenciales inválidas.", 401);
    }

    const sessionToken = createOpaqueSessionToken();
    const now = context.clock();
    const nowIso = now.toISOString();
    const sessionTtlHours = rememberMe
      ? context.config.adminRememberMeSessionTtlHours
      : context.config.adminSessionTtlHours;
    const expiresAt = new Date(now.getTime() + sessionTtlHours * 60 * 60 * 1000).toISOString();

    const session = await repositories.adminSessions.create({
      id: randomUUID(),
      userId: user.id,
      sessionTokenHash: hashOpaqueToken(sessionToken),
      createdAt: nowIso,
      lastSeenAt: nowIso,
      expiresAt,
    });

    return {
      user,
      session,
      sessionToken,
      sessionTtlHours,
    };
  });
}
