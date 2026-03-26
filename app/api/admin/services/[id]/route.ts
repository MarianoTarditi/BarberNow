import { NextResponse } from "next/server";
import { z } from "zod";

import { upsertService } from "@/src/application/admin/upsert-service";
import { requireAdminAccess } from "@/src/infrastructure/http/admin-guard";
import { toErrorResponse } from "@/src/infrastructure/http/route-errors";
import { getApplicationContext } from "@/src/lib/container";

const serviceSchema = z.object({
  name: z.string().min(2),
  description: z.string().optional(),
  durationMinutes: z.number().int().positive(),
  referencePrice: z.number().int().min(0),
  enabled: z.boolean(),
});

export async function PUT(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    requireAdminAccess(request);
    const payload = serviceSchema.parse(await request.json());
    const { id } = await params;
    const service = await upsertService(getApplicationContext(), {
      id,
      ...payload,
    });

    return NextResponse.json({ service });
  } catch (error) {
    return toErrorResponse(error);
  }
}
