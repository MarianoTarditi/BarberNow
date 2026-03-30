import type { ApplicationContext } from "@/src/application/context";
import { hashOpaqueToken } from "@/src/application/auth/password-hash";

export async function logoutAdmin(context: ApplicationContext, sessionToken: string | null | undefined) {
  if (!sessionToken) {
    return false;
  }

  await context.repositories.adminSessions.deleteByTokenHash(hashOpaqueToken(sessionToken));
  return true;
}
