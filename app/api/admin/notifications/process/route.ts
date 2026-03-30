import { NextResponse } from "next/server";

import { processNotificationJobs } from "@/src/application/notifications/process-notification-jobs";
import { requireAdminApiAccess } from "@/src/infrastructure/http/admin-guard";
import { getFakeNotificationDeliveries } from "@/src/infrastructure/notifications/smtp-gateway";
import { toErrorResponse } from "@/src/infrastructure/http/route-errors";
import { getApplicationContext } from "@/src/lib/container";

export async function POST(request: Request) {
  try {
    await requireAdminApiAccess(request);
    const result = await processNotificationJobs(getApplicationContext());

    return NextResponse.json({
      result,
      fakeDeliveries: getFakeNotificationDeliveries(),
    });
  } catch (error) {
    return toErrorResponse(error);
  }
}
