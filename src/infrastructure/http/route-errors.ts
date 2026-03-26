import { ZodError } from "zod";
import { NextResponse } from "next/server";

import { AppError } from "@/src/application/errors";

export function toErrorResponse(error: unknown) {
  if (error instanceof ZodError) {
    return NextResponse.json(
      {
        error: "Payload inválido.",
        details: error.flatten(),
      },
      { status: 400 },
    );
  }

  if (error instanceof AppError) {
    return NextResponse.json(
      {
        error: error.message,
        code: error.code,
        details: error.details,
      },
      { status: error.statusCode },
    );
  }

  const candidate = error as Error;

  if (candidate?.message === "SLOT_UNAVAILABLE") {
    return NextResponse.json(
      {
        error: "Ese horario ya no está disponible.",
        code: "SLOT_UNAVAILABLE",
      },
      { status: 409 },
    );
  }

  if (candidate?.message === "APPOINTMENT_NOT_FOUND") {
    return NextResponse.json(
      {
        error: "Turno inexistente.",
        code: "NOT_FOUND",
      },
      { status: 404 },
    );
  }

  console.error(error);

  return NextResponse.json(
    {
      error: "Algo falló del lado del servidor.",
      code: "INTERNAL_SERVER_ERROR",
    },
    { status: 500 },
  );
}
