import { NextResponse } from "next/server";
import { z } from "zod";

import { setWorkingHours } from "@/src/application/admin/set-working-hours";
import { requireAdminApiAccess } from "@/src/infrastructure/http/admin-guard";
import { toErrorResponse } from "@/src/infrastructure/http/route-errors";
import { getApplicationContext } from "@/src/lib/container";

const workingHoursSchema = z.object({
  items: z.array(
    z.object({
      id: z.string().optional(),
      dayOfWeek: z.enum([
        "sunday",
        "monday",
        "tuesday",
        "wednesday",
        "thursday",
        "friday",
        "saturday",
      ]),
      startTime: z.string().regex(/^\d{2}:\d{2}$/),
      endTime: z.string().regex(/^\d{2}:\d{2}$/),
      enabled: z.boolean(),
    }),
  ),
});

export async function PUT(request: Request) {
  try {
    await requireAdminApiAccess(request);
    const payload = workingHoursSchema.parse(await request.json());
    const items = await setWorkingHours(getApplicationContext(), payload.items);

    return NextResponse.json({ items });
  } catch (error) {
    return toErrorResponse(error);
  }
}
