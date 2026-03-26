import { NextResponse } from "next/server";
import { z } from "zod";

import { createPublicBooking } from "@/src/application/booking/create-public-booking";
import { getApplicationContext } from "@/src/lib/container";
import { toErrorResponse } from "@/src/infrastructure/http/route-errors";

const bookingSchema = z.object({
  serviceId: z.string().min(1),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  startTime: z.string().regex(/^\d{2}:\d{2}$/),
  customerName: z.string().min(2),
  customerContact: z.string().min(4),
});

export async function POST(request: Request) {
  try {
    const payload = bookingSchema.parse(await request.json());
    const result = await createPublicBooking(getApplicationContext(), payload);

    return NextResponse.json(result, { status: 201 });
  } catch (error) {
    return toErrorResponse(error);
  }
}
