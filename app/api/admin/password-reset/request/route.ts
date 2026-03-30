import { NextResponse } from "next/server";
import { z } from "zod";

import { requestAdminPasswordReset } from "@/src/application/auth/request-admin-password-reset";
import { AppError } from "@/src/application/errors";
import { toErrorResponse } from "@/src/infrastructure/http/route-errors";
import { getApplicationContext } from "@/src/lib/container";

const requestSchema = z.object({
  email: z.string().trim().email("Ingresá un email válido."),
});

async function readPayload(request: Request) {
  const contentType = request.headers.get("content-type")?.toLowerCase() ?? "";

  if (!contentType.includes("application/json")) {
    throw new AppError(
      "VALIDATION_ERROR",
      "Necesitás enviar el email en JSON para recuperar la contraseña.",
      400,
    );
  }

  let body: unknown;

  try {
    body = await request.json();
  } catch {
    throw new AppError(
      "VALIDATION_ERROR",
      "El body del pedido de recuperación no puede venir vacío.",
      400,
    );
  }

  const parsed = requestSchema.safeParse(body);

  if (!parsed.success) {
    throw new AppError(
      "VALIDATION_ERROR",
      "Completá un email válido para continuar.",
      400,
      parsed.error.flatten(),
    );
  }

  return parsed.data;
}

export async function POST(request: Request) {
  try {
    const payload = await readPayload(request);
    const result = await requestAdminPasswordReset(getApplicationContext(), payload);

    return NextResponse.json(result, { status: 202 });
  } catch (error) {
    return toErrorResponse(error);
  }
}
