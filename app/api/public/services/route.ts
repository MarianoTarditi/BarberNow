import { NextResponse } from "next/server";

import { getPublicServices } from "@/src/application/booking/get-public-services";
import { getApplicationContext } from "@/src/lib/container";
import { toErrorResponse } from "@/src/infrastructure/http/route-errors";

export async function GET() {
  try {
    const services = await getPublicServices(getApplicationContext());

    return NextResponse.json({ services });
  } catch (error) {
    return toErrorResponse(error);
  }
}
