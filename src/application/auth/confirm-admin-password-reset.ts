import type { ApplicationContext } from "@/src/application/context";
import { AppError } from "@/src/application/errors";
import { createPasswordHash, hashOpaqueToken } from "@/src/application/auth/password-hash";

export type ConfirmAdminPasswordResetInput = {
  token: string;
  password: string;
};

export async function confirmAdminPasswordReset(
  context: ApplicationContext,
  input: ConfirmAdminPasswordResetInput,
) {
  const token = input.token.trim();
  const password = input.password.trim();

  if (!token) {
    throw new AppError("VALIDATION_ERROR", "El token de recuperación es obligatorio.", 400);
  }

  if (!password) {
    throw new AppError("VALIDATION_ERROR", "Completá la nueva contraseña.", 400);
  }

  if (password.length < 8) {
    throw new AppError(
      "VALIDATION_ERROR",
      "La nueva contraseña debe tener al menos 8 caracteres.",
      400,
    );
  }

  await context.repositories.transactions.runInTransaction(async (repositories) => {
    const nowIso = context.clock().toISOString();
    await repositories.adminPasswordResetTokens.deleteExpired(nowIso);

    const resetToken = await repositories.adminPasswordResetTokens.consumeByTokenHash(
      hashOpaqueToken(token),
      nowIso,
    );

    if (!resetToken) {
      throw new AppError(
        "INVALID_RESET_TOKEN",
        "El enlace para cambiar la contraseña no es válido o venció.",
        400,
      );
    }

    const user = await repositories.adminUsers.findById(resetToken.userId);

    if (!user) {
      throw new AppError(
        "INVALID_RESET_TOKEN",
        "El enlace para cambiar la contraseña no es válido o venció.",
        400,
      );
    }

    await repositories.adminUsers.updatePasswordHash(
      user.id,
      createPasswordHash(password),
      nowIso,
    );
    await repositories.adminSessions.deleteByUserId(user.id);
    await repositories.adminPasswordResetTokens.deleteByUserId(user.id);
  });

  return {
    message: "La contraseña se actualizó correctamente.",
  };
}
