import { NextRequest, NextResponse } from "next/server";
import { VisibilityStatus } from "@prisma/client";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { handleApiError, requireApiUser } from "@/lib/api-utils";
import { deleteStoredObject } from "@/lib/storage";

const updateProductSchema = z.object({
  name: z.string().trim().min(2).max(160).optional(),
  sku: z.string().trim().max(80).optional().nullable(),
  category: z.string().trim().min(2).max(100).optional(),
  targetPricePkr: z.number().int().nonnegative().optional().nullable(),
  offerText: z.string().trim().max(160).optional().nullable(),
  codAvailable: z.boolean().optional(),
  youtubeTitle: z.string().trim().min(2).max(100).optional(),
  description: z.string().trim().max(5000).optional(),
  tags: z.array(z.string().trim().min(1).max(40)).max(30).optional(),
  defaultVisibility: z.nativeEnum(VisibilityStatus).optional(),
  youtubeCategoryId: z.string().trim().max(10).optional(),
  budgetCampaignId: z.string().trim().optional().nullable(),
  audienceSegmentId: z.string().trim().optional().nullable(),
  project1VideoId: z.string().trim().optional().nullable(),
});

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { user, errorResponse } = await requireApiUser();
    if (errorResponse || !user) return errorResponse!;
    const { id } = await context.params;

    const product = await prisma.product.findFirst({
      where: { id, project: { userId: user.id } },
      include: {
        images: { orderBy: { sortOrder: "asc" } },
        videos: { orderBy: { createdAt: "desc" } },
        budgetCampaign: true,
        audienceSegment: true,
        project1Video: {
          include: {
            comments: { orderBy: { likes: "desc" }, take: 50 },
          },
        },
      },
    });

    if (!product) {
      return NextResponse.json({ error: "Product not found." }, { status: 404 });
    }

    return NextResponse.json({ product });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { user, errorResponse } = await requireApiUser();
    if (errorResponse || !user) return errorResponse!;
    const { id } = await context.params;

    const existing = await prisma.product.findFirst({
      where: { id, project: { userId: user.id } },
    });
    if (!existing) {
      return NextResponse.json({ error: "Product not found." }, { status: 404 });
    }

    const body = updateProductSchema.parse(await req.json());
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

    const product = await prisma.product.update({
      where: { id },
      data: {
        ...(body.name !== undefined ? { name: body.name } : {}),
        ...(body.sku !== undefined ? { sku: body.sku } : {}),
        ...(body.category !== undefined ? { category: body.category } : {}),
        ...(body.targetPricePkr !== undefined ? { targetPricePkr: body.targetPricePkr } : {}),
        ...(body.offerText !== undefined ? { offerText: body.offerText } : {}),
        ...(body.codAvailable !== undefined ? { codAvailable: body.codAvailable } : {}),
        ...(body.youtubeTitle !== undefined ? { youtubeTitle: body.youtubeTitle } : {}),
        ...(body.description !== undefined ? { description: body.description } : {}),
        ...(body.tags !== undefined ? { tags: body.tags } : {}),
        ...(body.defaultVisibility !== undefined
          ? { defaultVisibility: body.defaultVisibility }
          : {}),
        ...(body.youtubeCategoryId !== undefined
          ? { youtubeCategoryId: body.youtubeCategoryId }
          : {}),
        ...(body.budgetCampaignId !== undefined
          ? { budgetCampaignId: body.budgetCampaignId || null }
          : {}),
        ...(body.audienceSegmentId !== undefined
          ? { audienceSegmentId: body.audienceSegmentId || null }
          : {}),
        ...(body.project1VideoId !== undefined
          ? { project1VideoId: body.project1VideoId || null }
          : {}),
      },
      include: {
        images: { orderBy: { sortOrder: "asc" } },
        budgetCampaign: true,
        audienceSegment: true,
        project1Video: true,
      },
    });

    return NextResponse.json({ product });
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

    const existing = await prisma.product.findFirst({
      where: { id, project: { userId: user.id } },
      include: { images: true },
    });
    if (!existing) {
      return NextResponse.json({ error: "Product not found." }, { status: 404 });
    }

    for (const img of existing.images) {
      await deleteStoredObject(
        img.storageKey,
        img.storageDriver === "local" ? "local" : "r2"
      ).catch(() => {});
    }

    await prisma.product.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}
