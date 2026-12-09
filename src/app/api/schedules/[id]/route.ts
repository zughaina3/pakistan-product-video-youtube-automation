import { NextRequest, NextResponse } from "next/server";
import { JobStatus, VisibilityStatus } from "@prisma/client";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { handleApiError, requireApiUser } from "@/lib/api-utils";
import { isValidTimeZone, zonedWallTimeToUtc } from "@/lib/timezone";
import { enqueuePublishJob, removeEnqueuedPublishJob } from "@/lib/queue";

const patchScheduleSchema = z.object({
  title: z.string().trim().min(2).max(100).optional(),
  description: z.string().trim().max(5000).optional(),
  tags: z.array(z.string().trim().min(1).max(40)).max(30).optional(),
  visibility: z.nativeEnum(VisibilityStatus).optional(),
  youtubeChannelId: z.string().min(1).optional(),
  localDateTime: z.string().min(10).optional(),
  timezone: z.string().trim().optional(),
});

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { user, errorResponse } = await requireApiUser();
    if (errorResponse || !user) return errorResponse!;
    const { id } = await context.params;

    const existing = await prisma.scheduledPublishJob.findFirst({
      where: { id, project: { userId: user.id } },
    });
    if (!existing) {
      return NextResponse.json({ error: "Scheduled job not found." }, { status: 404 });
    }

    if (
      existing.status === JobStatus.PUBLISHED ||
      existing.status === JobStatus.PROCESSING
    ) {
      return NextResponse.json(
        { error: `Cannot edit a job in ${existing.status} state.` },
        { status: 409 }
      );
    }

    const body = patchScheduleSchema.parse(await req.json());
    const tz = body.timezone ?? existing.timezone;
    if (!isValidTimeZone(tz)) {
      return NextResponse.json({ error: `Invalid timezone: ${tz}` }, { status: 400 });
    }

    let nextScheduledUtc = existing.scheduledForUtc;
    let nextStatus = existing.status;

    if (body.localDateTime) {
      nextScheduledUtc = zonedWallTimeToUtc(body.localDateTime, tz);
      nextStatus =
        nextScheduledUtc.getTime() <= Date.now() + 5000
          ? JobStatus.PENDING
          : JobStatus.SCHEDULED;
    }

    const updated = await prisma.scheduledPublishJob.update({
      where: { id },
      data: {
        ...(body.title !== undefined ? { title: body.title } : {}),
        ...(body.description !== undefined ? { description: body.description } : {}),
        ...(body.tags !== undefined ? { tags: body.tags } : {}),
        ...(body.visibility !== undefined ? { visibility: body.visibility } : {}),
        ...(body.youtubeChannelId !== undefined
          ? { youtubeChannelId: body.youtubeChannelId }
          : {}),
        scheduledForUtc: nextScheduledUtc,
        timezone: tz,
        status: nextStatus,
        nextRetryAt: null,
        lastError: null,
      },
    });

    const bullJobId = await enqueuePublishJob(updated.id, nextScheduledUtc);
    if (bullJobId) {
      await prisma.scheduledPublishJob.update({
        where: { id },
        data: { bullJobId },
      });
    }

    return NextResponse.json({ job: { ...updated, bullJobId } });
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

    const existing = await prisma.scheduledPublishJob.findFirst({
      where: { id, project: { userId: user.id } },
    });
    if (!existing) {
      return NextResponse.json({ error: "Scheduled job not found." }, { status: 404 });
    }
    if (existing.status === JobStatus.PROCESSING) {
      return NextResponse.json(
        { error: "Cannot delete a job while it is actively uploading." },
        { status: 409 }
      );
    }

    await removeEnqueuedPublishJob(id);
    await prisma.scheduledPublishJob.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}
