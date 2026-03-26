import { randomUUID } from "node:crypto";

import type { ApplicationContext } from "@/src/application/context";
import { AppError } from "@/src/application/errors";

type UpsertServiceInput = {
  id?: string;
  name: string;
  description?: string;
  durationMinutes: number;
  referencePrice: number;
  enabled: boolean;
};

function slugify(value: string) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
}

export async function upsertService(
  context: ApplicationContext,
  input: UpsertServiceInput,
) {
  const name = input.name.trim();
  const safeId =
    input.id && input.id !== "nuevo" && input.id !== "auto" ? input.id.trim() : "";

  if (!name || input.durationMinutes <= 0 || input.referencePrice < 0) {
    throw new AppError("VALIDATION_ERROR", "Servicio inválido.");
  }

  return context.repositories.services.upsert({
    id: safeId || `svc-${slugify(name) || randomUUID()}`,
    name,
    description: input.description?.trim() ?? "",
    durationMinutes: input.durationMinutes,
    referencePrice: input.referencePrice,
    enabled: input.enabled,
  });
}
