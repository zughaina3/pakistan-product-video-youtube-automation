import { NextRequest, NextResponse } from "next/server";
import { ChannelStatus, JobStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { handleApiError, requireApiUser } from "@/lib/api-utils";

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { user, errorResponse } = await requireApiUser();
    if (errorResponse || !user) return errorResponse!;
    const { id } = await context.params;

    const channel = await prisma.youTubeChannel.findFirst({
      where: { id, userId: user.id },
      include: {
        scheduledJobs: {
          where: { status: { in: [JobStatus.SCHEDULED, JobStatus.PENDING, JobStatus.PROCESSING] } },
        },
      },
    });

    if (!channel) {
      return NextResponse.json({ error: "YouTube channel not found." }, { status: 404 });
    }

    if (channel.scheduledJobs.length > 0) {
      await prisma.youTubeChannel.update({
        where: { id },
        data: {
          status: ChannelStatus.DISCONNECTED,
          lastError: "Disconnected by user while historical/scheduled jobs reference this channel.",
        },
      });
      return NextResponse.json({ ok: true, mode: "disconnected" });
    }

    await prisma.youTubeChannel.delete({ where: { id } });
    return NextResponse.json({ ok: true, mode: "deleted" });
  } catch (err) {
    return handleApiError(err);
  }
}
