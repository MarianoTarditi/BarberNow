import { NextResponse } from "next/server";

import { createPublicBooking } from "@/src/application/booking/create-public-booking";
import { getApplicationContext } from "@/src/lib/container";
import { publicBookingPayloadSchema } from "@/src/domain/booking/public-booking-validation";
import { toErrorResponse } from "@/src/infrastructure/http/route-errors";

export async function POST(request: Request) {
  try {
    const payload = publicBookingPayloadSchema.parse(await request.json());
    const result = await createPublicBooking(getApplicationContext(), payload);

    return NextResponse.json(result, { status: 201 });
  } catch (error) {
    return toErrorResponse(error);
  }
}
