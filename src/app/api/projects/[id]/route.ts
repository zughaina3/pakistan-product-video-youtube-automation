import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { handleApiError, requireApiUser } from "@/lib/api-utils";
import { isValidTimeZone } from "@/lib/timezone";

const updateProjectSchema = z.object({
  name: z.string().trim().min(2).max(120).optional(),
  brandName: z.string().trim().max(100).optional().nullable(),
  description: z.string().trim().max(1000).optional().nullable(),
  defaultTz: z.string().trim().optional(),
  isActive: z.boolean().optional(),
  budgetCampaignId: z.string().trim().optional().nullable(),
  audienceSegmentId: z.string().trim().optional().nullable(),
  linkProject1VideoId: z.string().trim().optional().nullable(),
  unlinkProject1VideoId: z.string().trim().optional().nullable(),
});

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { user, errorResponse } = await requireApiUser();
    if (errorResponse || !user) return errorResponse!;
    const { id } = await context.params;

    const existing = await prisma.project.findFirst({
      where: { id, userId: user.id },
    });
    if (!existing) {
      return NextResponse.json({ error: "Project not found." }, { status: 404 });
    }

    const body = updateProjectSchema.parse(await req.json());
    if (body.defaultTz && !isValidTimeZone(body.defaultTz)) {
      return NextResponse.json({ error: "Invalid timezone identifier." }, { status: 400 });
    }

    if (body.linkProject1VideoId) {
      const p1Video = await prisma.project1Video.findUnique({
        where: { videoId: body.linkProject1VideoId },
      });
      if (!p1Video) {
        return NextResponse.json(
          { error: "Referenced Project 1 video does not exist in imported dataset." },
          { status: 404 }
        );
      }
      await prisma.project1Reference.upsert({
        where: {
          projectId_project1VideoId: {
            projectId: id,
            project1VideoId: body.linkProject1VideoId,
          },
        },
        update: {},
        create: {
          projectId: id,
          project1VideoId: body.linkProject1VideoId,
        },
      });
    }

    if (body.unlinkProject1VideoId) {
      await prisma.project1Reference.deleteMany({
        where: { projectId: id, project1VideoId: body.unlinkProject1VideoId },
      });
    }

    const updated = await prisma.project.update({
      where: { id },
      data: {
        ...(body.name !== undefined ? { name: body.name } : {}),
        ...(body.brandName !== undefined ? { brandName: body.brandName } : {}),
        ...(body.description !== undefined ? { description: body.description } : {}),
        ...(body.defaultTz !== undefined ? { defaultTz: body.defaultTz } : {}),
        ...(body.isActive !== undefined ? { isActive: body.isActive } : {}),
        ...(body.budgetCampaignId !== undefined
          ? { budgetCampaignId: body.budgetCampaignId || null }
          : {}),
        ...(body.audienceSegmentId !== undefined
          ? { audienceSegmentId: body.audienceSegmentId || null }
          : {}),
      },
      include: {
        budgetCampaign: true,
        audienceSegment: true,
        project1Links: {
          include: {
            project1Video: {
              include: { _count: { select: { comments: true } } },
            },
          },
        },
      },
    });

    return NextResponse.json({ project: updated });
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

    const existing = await prisma.project.findFirst({
      where: { id, userId: user.id },
    });
    if (!existing) {
      return NextResponse.json({ error: "Project not found." }, { status: 404 });
    }

    await prisma.project.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}
