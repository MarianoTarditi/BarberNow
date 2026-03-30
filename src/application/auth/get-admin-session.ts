import type { ApplicationContext } from "@/src/application/context";
import { AppError } from "@/src/application/errors";
import { hashOpaqueToken } from "@/src/application/auth/password-hash";

export async function getAdminSession(context: ApplicationContext, sessionToken: string) {
  if (!sessionToken) {
    throw new AppError("UNAUTHORIZED", "Necesitás iniciar sesión para entrar al panel.", 401);
  }

  const nowIso = context.clock().toISOString();
  await context.repositories.adminSessions.deleteExpired(nowIso);

  const session = await context.repositories.adminSessions.findByTokenHash(
    hashOpaqueToken(sessionToken),
  );

  if (!session || session.expiresAt <= nowIso) {
    throw new AppError("UNAUTHORIZED", "La sesión no existe o venció.", 401);
  }

  const user = await context.repositories.adminUsers.findById(session.userId);

  if (!user) {
    throw new AppError("UNAUTHORIZED", "No pude validar tu sesión admin.", 401);
  }

  await context.repositories.adminSessions.touch(session.id, nowIso);

  return {
    session: {
      ...session,
      lastSeenAt: nowIso,
    },
    user,
  };
}
