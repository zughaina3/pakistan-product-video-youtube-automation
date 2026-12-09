import { NextRequest, NextResponse } from "next/server";
import { VisibilityStatus } from "@prisma/client";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { handleApiError, requireApiUser } from "@/lib/api-utils";

const createProductSchema = z.object({
  projectId: z.string().min(1),
  name: z.string().trim().min(2).max(160),
  sku: z.string().trim().max(80).optional().nullable(),
  category: z.string().trim().min(2).max(100),
  targetPricePkr: z.number().int().nonnegative().optional().nullable(),
  offerText: z.string().trim().max(160).optional().nullable(),
  codAvailable: z.boolean().optional(),
  youtubeTitle: z.string().trim().min(2).max(100),
  description: z.string().trim().max(5000),
  tags: z.array(z.string().trim().min(1).max(40)).max(30).optional(),
  defaultVisibility: z.nativeEnum(VisibilityStatus).optional(),
  youtubeCategoryId: z.string().trim().max(10).optional(),
  budgetCampaignId: z.string().trim().optional().nullable(),
  audienceSegmentId: z.string().trim().optional().nullable(),
  project1VideoId: z.string().trim().optional().nullable(),
});

export async function GET(req: NextRequest) {
  try {
    const { user, errorResponse } = await requireApiUser();
    if (errorResponse || !user) return errorResponse!;

    const projectId = req.nextUrl.searchParams.get("projectId")?.trim();

    const products = await prisma.product.findMany({
      where: {
        project: { userId: user.id },
        ...(projectId ? { projectId } : {}),
      },
      orderBy: { updatedAt: "desc" },
      include: {
        images: { orderBy: { sortOrder: "asc" } },
        budgetCampaign: true,
        audienceSegment: true,
        project1Video: {
          include: {
            _count: { select: { comments: true } },
          },
        },
        _count: {
          select: { videos: true, scheduledJobs: true },
        },
      },
    });

    return NextResponse.json({ products });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const { user, errorResponse } = await requireApiUser();
    if (errorResponse || !user) return errorResponse!;

    const body = createProductSchema.parse(await req.json());
    const project = await prisma.project.findFirst({
      where: { id: body.projectId, userId: user.id },
    });
    if (!project) {
      return NextResponse.json({ error: "Project not found." }, { status: 404 });
    }

    if (body.project1VideoId) {
      const p1 = await prisma.project1Video.findUnique({
        where: { videoId: body.project1VideoId },
      });
      if (!p1) {
        return NextResponse.json(
          { error: "Selected Project 1 reference video does not exist." },
          { status: 400 }
        );
      }
    }

    const product = await prisma.product.create({
      data: {
        projectId: body.projectId,
        name: body.name,
        sku: body.sku || null,
        category: body.category,
        targetPricePkr: body.targetPricePkr ?? null,
        offerText: body.offerText || null,
        codAvailable: body.codAvailable ?? true,
        youtubeTitle: body.youtubeTitle,
        description: body.description,
        tags: body.tags ?? [],
        defaultVisibility: body.defaultVisibility ?? VisibilityStatus.PRIVATE,
        youtubeCategoryId: body.youtubeCategoryId || "26",
        budgetCampaignId: body.budgetCampaignId || null,
        audienceSegmentId: body.audienceSegmentId || null,
        project1VideoId: body.project1VideoId || null,
      },
      include: {
        images: true,
        budgetCampaign: true,
        audienceSegment: true,
        project1Video: true,
      },
    });

    return NextResponse.json({ product }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
