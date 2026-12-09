import { NextRequest, NextResponse } from "next/server";
import { JobStatus, PublishOutcome } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { handleApiError, requireApiUser } from "@/lib/api-utils";
import { removeEnqueuedPublishJob } from "@/lib/queue";

export async function POST(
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
    if (
      existing.status === JobStatus.PUBLISHED ||
      existing.status === JobStatus.PROCESSING
    ) {
      return NextResponse.json(
        { error: `Cannot cancel a job in ${existing.status} state.` },
        { status: 409 }
      );
    }

    await removeEnqueuedPublishJob(id);

    const job = await prisma.scheduledPublishJob.update({
      where: { id },
      data: {
        status: JobStatus.CANCELLED,
        lockToken: null,
        lockedAt: null,
        nextRetryAt: null,
      },
    });

    await prisma.publishLog.create({
      data: {
        jobId: id,
        attempt: existing.attempts,
        outcome: PublishOutcome.CANCELLED,
        message: "Scheduled upload cancelled by user.",
      },
    });

    return NextResponse.json({ job });
  } catch (err) {
    return handleApiError(err);
  }
}
