import { timingSafeEqual } from "node:crypto";

import { NextResponse } from "next/server";

import { AppError } from "@/src/application/errors";
import { processNotificationJobs } from "@/src/application/notifications/process-notification-jobs";
import { toErrorResponse } from "@/src/infrastructure/http/route-errors";
import { getFakeNotificationDeliveries } from "@/src/infrastructure/notifications/smtp-gateway";
import { getApplicationContext } from "@/src/lib/container";
import { env } from "@/src/lib/env";

function readInternalToken(request: Request) {
  const authorization = request.headers.get("authorization") ?? "";

  if (authorization.startsWith("Bearer ")) {
    return authorization.slice("Bearer ".length).trim();
  }

  return request.headers.get("x-notification-cron-token")?.trim() ?? "";
}

function assertInternalNotificationAccess(request: Request) {
  if (!env.notificationCronToken) {
    throw new AppError(
      "NOTIFICATION_CRON_NOT_CONFIGURED",
      "Configurá NOTIFICATION_CRON_TOKEN para usar el endpoint interno.",
      503,
    );
  }

  const providedToken = readInternalToken(request);

  if (!providedToken) {
    throw new AppError("UNAUTHORIZED", "Falta el token interno de notificaciones.", 401);
  }

  const expected = Buffer.from(env.notificationCronToken, "utf8");
  const provided = Buffer.from(providedToken, "utf8");

  if (expected.length !== provided.length || !timingSafeEqual(expected, provided)) {
    throw new AppError("UNAUTHORIZED", "Token interno inválido.", 401);
  }
}

export async function POST(request: Request) {
  try {
    assertInternalNotificationAccess(request);

    const result = await processNotificationJobs(getApplicationContext(), {
      workerId: "internal-cron",
    });

    return NextResponse.json({
      result,
      fakeDeliveries: getFakeNotificationDeliveries(),
    });
  } catch (error) {
    return toErrorResponse(error);
  }
}
