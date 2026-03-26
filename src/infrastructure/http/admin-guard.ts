import { AppError } from "@/src/application/errors";
import { env } from "@/src/lib/env";

export function requireAdminAccess(request: Request) {
  if (!env.adminApiToken) {
    return { mode: "open" as const };
  }

  const providedToken = request.headers.get("x-admin-token");

  if (!providedToken || providedToken !== env.adminApiToken) {
    throw new AppError(
      "FORBIDDEN",
      "Token admin inválido o ausente. Configuralo en ADMIN_API_TOKEN.",
      403,
    );
  }

  return { mode: "token" as const };
}
