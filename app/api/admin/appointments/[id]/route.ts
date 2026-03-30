import { NextResponse } from "next/server";
import { z } from "zod";

import { cancelAppointment } from "@/src/application/admin/cancel-appointment";
import { rescheduleAppointment } from "@/src/application/admin/reschedule-appointment";
import { requireAdminApiAccess } from "@/src/infrastructure/http/admin-guard";
import { toErrorResponse } from "@/src/infrastructure/http/route-errors";
import { getApplicationContext } from "@/src/lib/container";

const patchSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("cancel"),
  }),
  z.object({
    action: z.literal("reschedule"),
    date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    startTime: z.string().regex(/^\d{2}:\d{2}$/),
  }),
]);

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    await requireAdminApiAccess(request);
    const { id } = await params;
    const payload = patchSchema.parse(await request.json());

    if (payload.action === "cancel") {
      const appointment = await cancelAppointment(getApplicationContext(), id);
      return NextResponse.json({ appointment });
    }

    const appointment = await rescheduleAppointment(getApplicationContext(), {
      appointmentId: id,
      date: payload.date,
      startTime: payload.startTime,
    });

    return NextResponse.json({ appointment });
  } catch (error) {
    return toErrorResponse(error);
  }
}
