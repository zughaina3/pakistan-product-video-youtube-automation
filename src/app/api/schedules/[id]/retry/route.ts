import { NextRequest, NextResponse } from "next/server";
import { JobStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { handleApiError, requireApiUser } from "@/lib/api-utils";
import { enqueuePublishJob } from "@/lib/queue";
import { processPublishJob } from "@/worker/publisher";

export async function POST(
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
      existing.status !== JobStatus.FAILED &&
      existing.status !== JobStatus.CANCELLED &&
      existing.status !== JobStatus.PENDING
    ) {
      return NextResponse.json(
        { error: `Only FAILED, CANCELLED, or PENDING jobs can be retried (current: ${existing.status}).` },
        { status: 409 }
      );
    }

    const body = await req.json().catch(() => ({}));
    const immediate = Boolean((body as { immediate?: boolean }).immediate);

    if (immediate) {
      // Reset lock/status to PENDING and execute directly
      await prisma.scheduledPublishJob.update({
        where: { id },
        data: {
          status: JobStatus.PENDING,
          lockToken: null,
          lockedAt: null,
          nextRetryAt: null,
          lastError: null,
        },
      });
      const result = await processPublishJob(id, { allowFailedRetry: true });
      const updated = await prisma.scheduledPublishJob.findUnique({
        where: { id },
        include: { publishLogs: { orderBy: { createdAt: "desc" }, take: 5 } },
      });
      return NextResponse.json({ result, job: updated });
    }

    const now = new Date();
    const job = await prisma.scheduledPublishJob.update({
      where: { id },
      data: {
        status: JobStatus.PENDING,
        scheduledForUtc: now,
        lockToken: null,
        lockedAt: null,
        nextRetryAt: now,
        lastError: null,
      },
    });
    await enqueuePublishJob(job.id, now);
    return NextResponse.json({ job });
  } catch (err) {
    return handleApiError(err);
  }
}
