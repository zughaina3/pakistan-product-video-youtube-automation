import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { handleApiError, requireApiUser } from "@/lib/api-utils";
import { isGoogleOAuthConfigured } from "@/lib/env";

export async function GET() {
  try {
    const { user, errorResponse } = await requireApiUser();
    if (errorResponse || !user) return errorResponse!;

    const channels = await prisma.youTubeChannel.findMany({
      where: { userId: user.id },
      orderBy: { updatedAt: "desc" },
      select: {
        id: true,
        channelId: true,
        channelTitle: true,
        channelHandle: true,
        googleAccountEmail: true,
        thumbnailUrl: true,
        subscriberCount: true,
        scopes: true,
        tokenExpiresAt: true,
        status: true,
        lastError: true,
        lastRefreshedAt: true,
        createdAt: true,
        updatedAt: true,
        _count: { select: { scheduledJobs: true } },
      },
    });

    return NextResponse.json({
      channels,
      oauthConfigured: isGoogleOAuthConfigured(),
    });
  } catch (err) {
    return handleApiError(err);
  }
}
