import { NextResponse } from "next/server";
import { z } from "zod";

import { deleteService } from "@/src/application/admin/delete-service";
import { upsertService } from "@/src/application/admin/upsert-service";
import { requireAdminApiAccess } from "@/src/infrastructure/http/admin-guard";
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
    await requireAdminApiAccess(request);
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

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    await requireAdminApiAccess(request);
    const { id } = await params;
    await deleteService(getApplicationContext(), id);

    return NextResponse.json({ ok: true });
  } catch (error) {
    return toErrorResponse(error);
  }
}
