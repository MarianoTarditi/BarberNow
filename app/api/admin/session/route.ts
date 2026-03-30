import { NextResponse } from "next/server";
import { z } from "zod";

import { getAdminSession } from "@/src/application/auth/get-admin-session";
import { loginAdmin } from "@/src/application/auth/login-admin";
import { logoutAdmin } from "@/src/application/auth/logout-admin";
import { AppError } from "@/src/application/errors";
import {
  clearAdminSessionCookie,
  readAdminSessionTokenFromRequest,
  requireAdminApiAccess,
  setAdminSessionCookie,
} from "@/src/infrastructure/http/admin-guard";
import { toErrorResponse } from "@/src/infrastructure/http/route-errors";
import { getApplicationContext } from "@/src/lib/container";

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
  rememberMe: z.boolean().optional(),
});

async function readLoginPayload(request: Request) {
  const contentType = request.headers.get("content-type")?.toLowerCase() ?? "";

  if (!contentType.includes("application/json")) {
    throw new AppError(
      "VALIDATION_ERROR",
      "Necesitás enviar credenciales en JSON para iniciar sesión.",
      400,
    );
  }

  const rawBody = await request.text();

  if (!rawBody.trim()) {
    throw new AppError("VALIDATION_ERROR", "El body del login no puede venir vacío.", 400);
  }

  try {
    const payload = JSON.parse(rawBody);
    const parsed = loginSchema.safeParse(payload);

    if (!parsed.success) {
      throw new AppError("VALIDATION_ERROR", "Revisá el login.", 400, parsed.error.flatten());
    }

    return parsed.data;
  } catch (error) {
    if (error instanceof SyntaxError) {
      throw new AppError("VALIDATION_ERROR", "El JSON del login es inválido.", 400);
    }

    throw error;
  }
}

export async function GET(request: Request) {
  try {
    const { user, session } = await requireAdminApiAccess(request);

    return NextResponse.json({
      user: {
        id: user.id,
        email: user.email,
        role: user.role,
      },
      session: {
        id: session.id,
        expiresAt: session.expiresAt,
        lastSeenAt: session.lastSeenAt,
      },
    });
  } catch (error) {
    return toErrorResponse(error);
  }
}

export async function POST(request: Request) {
  try {
    const payload = await readLoginPayload(request);
    const result = await loginAdmin(getApplicationContext(), payload);
    const response = NextResponse.json(
      {
        user: {
          id: result.user.id,
          email: result.user.email,
          role: result.user.role,
        },
        session: {
          id: result.session.id,
          expiresAt: result.session.expiresAt,
          lastSeenAt: result.session.lastSeenAt,
        },
      },
      { status: 201 },
    );

    setAdminSessionCookie(response, result.sessionToken, result.sessionTtlHours);
    return response;
  } catch (error) {
    return toErrorResponse(error);
  }
}

export async function DELETE(request: Request) {
  try {
    const context = getApplicationContext();
    const sessionToken = readAdminSessionTokenFromRequest(request);

    if (sessionToken) {
      try {
        await getAdminSession(context, sessionToken);
        await logoutAdmin(context, sessionToken);
      } catch (error) {
        if (!(error instanceof AppError) || error.statusCode !== 401) {
          throw error;
        }
      }
    }

    const response = NextResponse.json({ ok: true });
    clearAdminSessionCookie(response);
    return response;
  } catch (error) {
    return toErrorResponse(error);
  }
}
