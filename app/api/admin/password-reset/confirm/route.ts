import { NextResponse } from "next/server";
import { z } from "zod";

import { confirmAdminPasswordReset } from "@/src/application/auth/confirm-admin-password-reset";
import { AppError } from "@/src/application/errors";
import { toErrorResponse } from "@/src/infrastructure/http/route-errors";
import { getApplicationContext } from "@/src/lib/container";

const confirmSchema = z.object({
  token: z.string().trim().min(1, "Necesitás abrir el enlace de recuperación que te enviamos por email."),
  password: z.string().trim().min(8, "La nueva contraseña debe tener al menos 8 caracteres."),
});

async function readPayload(request: Request) {
  const contentType = request.headers.get("content-type")?.toLowerCase() ?? "";

  if (!contentType.includes("application/json")) {
    throw new AppError(
      "VALIDATION_ERROR",
      "Necesitás enviar el token y la contraseña en JSON.",
      400,
    );
  }

  let body: unknown;

  try {
    body = await request.json();
  } catch {
    throw new AppError(
      "VALIDATION_ERROR",
      "El body del cambio de contraseña no puede venir vacío.",
      400,
    );
  }

  const parsed = confirmSchema.safeParse(body);

  if (!parsed.success) {
    throw new AppError(
      "VALIDATION_ERROR",
      "Completá los campos requeridos para cambiar la contraseña.",
      400,
      parsed.error.flatten(),
    );
  }

  return parsed.data;
}

export async function POST(request: Request) {
  try {
    const payload = await readPayload(request);
    const result = await confirmAdminPasswordReset(getApplicationContext(), payload);

    return NextResponse.json(result);
  } catch (error) {
    return toErrorResponse(error);
  }
}
