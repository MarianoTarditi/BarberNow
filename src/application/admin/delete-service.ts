import type { ApplicationContext } from "@/src/application/context";
import { AppError } from "@/src/application/errors";

export async function deleteService(context: ApplicationContext, serviceId: string) {
  const safeId = serviceId.trim();

  if (!safeId) {
    throw new AppError("VALIDATION_ERROR", "Servicio inválido.");
  }

  try {
    await context.repositories.services.delete(safeId);
  } catch (error) {
    const candidate = error as Error;

    if (candidate?.message === "SERVICE_NOT_FOUND") {
      throw new AppError("NOT_FOUND", "Servicio inexistente.", 404);
    }

    if (candidate?.message === "SERVICE_IN_USE") {
      throw new AppError(
        "SERVICE_IN_USE",
        "No podés borrar un servicio que ya tiene turnos asociados.",
        409,
      );
    }

    throw error;
  }
}
