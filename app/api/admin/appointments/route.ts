import { NextResponse } from "next/server";
import { z } from "zod";

import { createAppointment } from "@/src/application/admin/create-appointment";
import { listAppointments } from "@/src/application/admin/list-appointments";
import { requireAdminApiAccess } from "@/src/infrastructure/http/admin-guard";
import { toErrorResponse } from "@/src/infrastructure/http/route-errors";
import { getApplicationContext } from "@/src/lib/container";

const createAppointmentSchema = z.object({
  serviceId: z.string().min(1),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  startTime: z.string().regex(/^\d{2}:\d{2}$/),
  customerName: z.string().min(2),
  customerContact: z.string().min(4),
});

export async function GET(request: Request) {
  try {
    await requireAdminApiAccess(request);
    const url = new URL(request.url);
    const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).parse(url.searchParams.get("date"));
    const result = await listAppointments(getApplicationContext(), date);

    return NextResponse.json(result);
  } catch (error) {
    return toErrorResponse(error);
  }
}

export async function POST(request: Request) {
  try {
    await requireAdminApiAccess(request);
    const payload = createAppointmentSchema.parse(await request.json());
    const appointment = await createAppointment(getApplicationContext(), payload);

    return NextResponse.json({ appointment }, { status: 201 });
  } catch (error) {
    return toErrorResponse(error);
  }
}
