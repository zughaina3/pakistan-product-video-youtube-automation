import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { handleApiError, requireApiUser } from "@/lib/api-utils";
import {
  importProject1Dataset,
  importProject2References,
  importProject3References,
} from "@/lib/phase-loaders";

/**
 * GET /api/phases
 * Returns strictly grounded records from Phases 1-3:
 * - Phase 1: exact videos & comments from Project 1 (pakistan-digital-marketing-intelligence)
 * - Phase 2: budget optimizer campaigns
 * - Phase 3: audience intelligence segments
 */
export async function GET(req: NextRequest) {
  try {
    const { errorResponse } = await requireApiUser();
    if (errorResponse) return errorResponse;

    const url = req.nextUrl;
    const brand = url.searchParams.get("brand")?.trim() || "";
    const q = url.searchParams.get("q")?.trim() || "";
    const videoId = url.searchParams.get("videoId")?.trim() || "";
    const take = Math.min(Number(url.searchParams.get("take") ?? "30"), 100);

    const videoWhere = {
      ...(brand ? { brand } : {}),
      ...(q
        ? {
            OR: [
              { title: { contains: q, mode: "insensitive" as const } },
              { brand: { contains: q, mode: "insensitive" as const } },
              { channelTitle: { contains: q, mode: "insensitive" as const } },
              { videoId: { contains: q, mode: "insensitive" as const } },
            ],
          }
        : {}),
    };

    const [
      project1VideoCount,
      project1CommentCount,
      brandsRaw,
      project1Videos,
      selectedComments,
      budgetCampaigns,
      audienceSegments,
    ] = await Promise.all([
      prisma.project1Video.count(),
      prisma.project1Comment.count(),
      prisma.project1Video.groupBy({
        by: ["brand"],
        _count: { videoId: true },
        orderBy: { _count: { videoId: "desc" } },
      }),
      prisma.project1Video.findMany({
        where: videoWhere,
        orderBy: { views: "desc" },
        take,
        include: {
          _count: { select: { comments: true } },
        },
      }),
      videoId
        ? prisma.project1Comment.findMany({
            where: { videoId },
            orderBy: { likes: "desc" },
            take: 100,
          })
        : Promise.resolve([]),
      prisma.budgetCampaignRef.findMany({ orderBy: { blendedRoas: "desc" } }),
      prisma.audienceSegmentRef.findMany({ orderBy: { segmentName: "asc" } }),
    ]);

    return NextResponse.json({
      phase1: {
        totalVideos: project1VideoCount,
        totalComments: project1CommentCount,
        brands: brandsRaw.map((b) => ({ brand: b.brand, count: b._count.videoId })),
        videos: project1Videos,
        selectedVideoId: videoId || null,
        selectedComments,
      },
      phase2: {
        budgetCampaigns,
      },
      phase3: {
        audienceSegments,
      },
    });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST() {
  try {
    const { errorResponse } = await requireApiUser();
    if (errorResponse) return errorResponse;

    const p1 = await importProject1Dataset(prisma);
    const p2 = await importProject2References(prisma);
    const p3 = await importProject3References(prisma);

    return NextResponse.json({
      imported: {
        phase1: p1,
        phase2: p2,
        phase3: p3,
      },
    });
  } catch (err) {
    return handleApiError(err);
  }
}
