import { NextRequest, NextResponse } from "next/server";
import { JobStatus, VisibilityStatus } from "@prisma/client";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { handleApiError, requireApiUser } from "@/lib/api-utils";
import { deleteStoredObject } from "@/lib/storage";

const updateVideoSchema = z.object({
  productId: z.string().trim().optional().nullable(),
  title: z.string().trim().min(2).max(100).optional(),
  description: z.string().trim().max(5000).optional(),
  tags: z.array(z.string().trim().min(1).max(40)).max(30).optional(),
  youtubeCategoryId: z.string().trim().max(10).optional(),
  visibility: z.nativeEnum(VisibilityStatus).optional(),
  thumbnailKey: z.string().optional().nullable(),
  thumbnailMimeType: z.string().optional().nullable(),
});

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { user, errorResponse } = await requireApiUser();
    if (errorResponse || !user) return errorResponse!;
    const { id } = await context.params;

    const existing = await prisma.videoAsset.findFirst({
      where: { id, project: { userId: user.id } },
    });
    if (!existing) {
      return NextResponse.json({ error: "Video asset not found." }, { status: 404 });
    }

    const body = updateVideoSchema.parse(await req.json());
    const video = await prisma.videoAsset.update({
      where: { id },
      data: {
        ...(body.productId !== undefined ? { productId: body.productId || null } : {}),
        ...(body.title !== undefined ? { title: body.title } : {}),
        ...(body.description !== undefined ? { description: body.description } : {}),
        ...(body.tags !== undefined ? { tags: body.tags } : {}),
        ...(body.youtubeCategoryId !== undefined
          ? { youtubeCategoryId: body.youtubeCategoryId }
          : {}),
        ...(body.visibility !== undefined ? { visibility: body.visibility } : {}),
        ...(body.thumbnailKey !== undefined ? { thumbnailKey: body.thumbnailKey || null } : {}),
        ...(body.thumbnailMimeType !== undefined
          ? { thumbnailMimeType: body.thumbnailMimeType || null }
          : {}),
      },
      include: {
        product: { select: { id: true, name: true, sku: true } },
      },
    });

    return NextResponse.json({ video });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { user, errorResponse } = await requireApiUser();
    if (errorResponse || !user) return errorResponse!;
    const { id } = await context.params;

    const existing = await prisma.videoAsset.findFirst({
      where: { id, project: { userId: user.id } },
      include: {
        scheduledJobs: {
          where: {
            status: { in: [JobStatus.SCHEDULED, JobStatus.PENDING, JobStatus.PROCESSING] },
          },
        },
      },
    });

    if (!existing) {
      return NextResponse.json({ error: "Video asset not found." }, { status: 404 });
    }

    if (existing.scheduledJobs.length > 0) {
      return NextResponse.json(
        {
          error:
            "Cannot delete video while it has active scheduled or processing publish jobs. Cancel those schedules first.",
        },
        { status: 409 }
      );
    }

    const driver = existing.storageDriver === "local" ? "local" : "r2";
    await deleteStoredObject(existing.storageKey, driver).catch(() => {});
    if (existing.thumbnailKey) {
      await deleteStoredObject(existing.thumbnailKey, driver).catch(() => {});
    }

    await prisma.videoAsset.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}
