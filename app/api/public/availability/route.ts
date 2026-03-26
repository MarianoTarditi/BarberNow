import { NextResponse } from "next/server";
import { z } from "zod";

import { getDayAvailability } from "@/src/application/booking/get-day-availability";
import { getApplicationContext } from "@/src/lib/container";
import { toErrorResponse } from "@/src/infrastructure/http/route-errors";

const querySchema = z.object({
  serviceId: z.string().min(1),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
});

export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const query = querySchema.parse({
      serviceId: url.searchParams.get("serviceId"),
      date: url.searchParams.get("date"),
    });

    const availability = await getDayAvailability(getApplicationContext(), query);

    return NextResponse.json(availability);
  } catch (error) {
    return toErrorResponse(error);
  }
}
