import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { handleApiError, requireApiUser } from "@/lib/api-utils";
import { ensureValidYouTubeAuth } from "@/lib/youtube";

export async function POST(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { user, errorResponse } = await requireApiUser();
    if (errorResponse || !user) return errorResponse!;
    const { id } = await context.params;

    const channel = await prisma.youTubeChannel.findFirst({
      where: { id, userId: user.id },
    });
    if (!channel) {
      return NextResponse.json({ error: "YouTube channel not found." }, { status: 404 });
    }

    const { tokenRefreshed } = await ensureValidYouTubeAuth(channel);
    const updated = await prisma.youTubeChannel.findUnique({
      where: { id },
      select: {
        id: true,
        channelId: true,
        channelTitle: true,
        status: true,
        tokenExpiresAt: true,
        lastRefreshedAt: true,
        lastError: true,
      },
    });

    return NextResponse.json({ tokenRefreshed, channel: updated });
  } catch (err) {
    return handleApiError(err);
  }
}
