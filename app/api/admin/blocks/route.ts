import { NextResponse } from "next/server";
import { z } from "zod";

import { createBlock } from "@/src/application/admin/create-block";
import { requireAdminApiAccess } from "@/src/infrastructure/http/admin-guard";
import { toErrorResponse } from "@/src/infrastructure/http/route-errors";
import { getApplicationContext } from "@/src/lib/container";

const blockSchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  startTime: z.string().regex(/^\d{2}:\d{2}$/),
  endTime: z.string().regex(/^\d{2}:\d{2}$/),
  reason: z.string().optional().default("Bloqueo manual"),
});

export async function POST(request: Request) {
  try {
    await requireAdminApiAccess(request);
    const payload = blockSchema.parse(await request.json());
    const block = await createBlock(getApplicationContext(), payload);

    return NextResponse.json({ block }, { status: 201 });
  } catch (error) {
    return toErrorResponse(error);
  }
}
