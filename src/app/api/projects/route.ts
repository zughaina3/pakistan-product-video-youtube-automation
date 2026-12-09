import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { handleApiError, requireApiUser } from "@/lib/api-utils";
import { APP_TIMEZONE_DEFAULT } from "@/lib/env";
import { isValidTimeZone } from "@/lib/timezone";

const createProjectSchema = z.object({
  name: z.string().trim().min(2).max(120),
  brandName: z.string().trim().max(100).optional().nullable(),
  description: z.string().trim().max(1000).optional().nullable(),
  defaultTz: z.string().trim().optional(),
  budgetCampaignId: z.string().trim().optional().nullable(),
  audienceSegmentId: z.string().trim().optional().nullable(),
});

export async function GET() {
  try {
    const { user, errorResponse } = await requireApiUser();
    if (errorResponse || !user) return errorResponse!;

    const projects = await prisma.project.findMany({
      where: { userId: user.id },
      orderBy: [{ isActive: "desc" }, { updatedAt: "desc" }],
      include: {
        budgetCampaign: true,
        audienceSegment: true,
        project1Links: {
          include: {
            project1Video: {
              include: {
                _count: { select: { comments: true } },
              },
            },
          },
        },
        _count: {
          select: {
            products: true,
            videoAssets: true,
            scheduledJobs: true,
          },
        },
      },
    });

    return NextResponse.json({ projects });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const { user, errorResponse } = await requireApiUser();
    if (errorResponse || !user) return errorResponse!;

    const body = createProjectSchema.parse(await req.json());
    const tz =
      body.defaultTz && isValidTimeZone(body.defaultTz)
        ? body.defaultTz
        : APP_TIMEZONE_DEFAULT;

    const project = await prisma.project.create({
      data: {
        userId: user.id,
        name: body.name,
        brandName: body.brandName || null,
        description: body.description || null,
        defaultTz: tz,
        budgetCampaignId: body.budgetCampaignId || null,
        audienceSegmentId: body.audienceSegmentId || null,
      },
      include: {
        budgetCampaign: true,
        audienceSegment: true,
      },
    });

    return NextResponse.json({ project }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
