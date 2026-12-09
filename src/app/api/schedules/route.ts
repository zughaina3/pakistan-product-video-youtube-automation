import { NextRequest, NextResponse } from "next/server";
import { ChannelStatus, JobStatus, VisibilityStatus } from "@prisma/client";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { handleApiError, requireApiUser } from "@/lib/api-utils";
import { APP_TIMEZONE_DEFAULT } from "@/lib/env";
import { isValidTimeZone, zonedWallTimeToUtc } from "@/lib/timezone";
import { enqueuePublishJob } from "@/lib/queue";

const createScheduleSchema = z.object({
  projectId: z.string().min(1),
  productId: z.string().trim().optional().nullable(),
  videoAssetId: z.string().min(1),
  youtubeChannelId: z.string().min(1),
  title: z.string().trim().min(2).max(100),
  description: z.string().trim().max(5000).default(""),
  tags: z.array(z.string().trim().min(1).max(40)).max(30).default([]),
  youtubeCategoryId: z.string().trim().max(10).default("26"),
  visibility: z.nativeEnum(VisibilityStatus).default(VisibilityStatus.PUBLIC),
  useYouTubeNativeSchedule: z.boolean().default(false),
  localDateTime: z.string().min(10),
  timezone: z.string().trim().default(APP_TIMEZONE_DEFAULT),
});

export async function GET(req: NextRequest) {
  try {
    const { user, errorResponse } = await requireApiUser();
    if (errorResponse || !user) return errorResponse!;

    const url = req.nextUrl;
    const projectId = url.searchParams.get("projectId")?.trim();
    const statusParam = url.searchParams.get("status")?.trim();
    const q = url.searchParams.get("q")?.trim();

    const baseWhere = {
      project: { userId: user.id },
      ...(projectId ? { projectId } : {}),
    };

    const filterWhere = {
      ...baseWhere,
      ...(statusParam && statusParam !== "ALL"
        ? statusParam === "PENDING_GROUP"
          ? { status: { in: [JobStatus.PENDING, JobStatus.PROCESSING] } }
          : (Object.values(JobStatus) as string[]).includes(statusParam)
            ? { status: statusParam as JobStatus }
            : {}
        : {}),
      ...(q
        ? {
            OR: [
              { title: { contains: q, mode: "insensitive" as const } },
              { description: { contains: q, mode: "insensitive" as const } },
              { youtubeVideoId: { contains: q, mode: "insensitive" as const } },
              { product: { name: { contains: q, mode: "insensitive" as const } } },
            ],
          }
        : {}),
    };

    const [groupedCounts, jobs] = await Promise.all([
      prisma.scheduledPublishJob.groupBy({
        by: ["status"],
        where: baseWhere,
        _count: { id: true },
      }),
      prisma.scheduledPublishJob.findMany({
        where: filterWhere,
        orderBy: [{ scheduledForUtc: "desc" }, { createdAt: "desc" }],
        include: {
          project: { select: { id: true, name: true, brandName: true } },
          product: {
            select: {
              id: true,
              name: true,
              sku: true,
              targetPricePkr: true,
              budgetCampaign: true,
              audienceSegment: true,
            },
          },
          videoAsset: {
            select: {
              id: true,
              title: true,
              originalFilename: true,
              mimeType: true,
              sizeBytes: true,
              storageKey: true,
              storageDriver: true,
              thumbnailKey: true,
            },
          },
          youtubeChannel: {
            select: {
              id: true,
              channelId: true,
              channelTitle: true,
              channelHandle: true,
              thumbnailUrl: true,
              status: true,
            },
          },
          publishLogs: {
            orderBy: { createdAt: "desc" },
            take: 10,
          },
        },
      }),
    ]);

    const counts = {
      scheduled: 0,
      pending: 0,
      processing: 0,
      published: 0,
      failed: 0,
      cancelled: 0,
    };
    for (const row of groupedCounts) {
      if (row.status === JobStatus.SCHEDULED) counts.scheduled = row._count.id;
      if (row.status === JobStatus.PENDING) counts.pending = row._count.id;
      if (row.status === JobStatus.PROCESSING) counts.processing = row._count.id;
      if (row.status === JobStatus.PUBLISHED) counts.published = row._count.id;
      if (row.status === JobStatus.FAILED) counts.failed = row._count.id;
      if (row.status === JobStatus.CANCELLED) counts.cancelled = row._count.id;
    }

    return NextResponse.json({ counts, jobs });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const { user, errorResponse } = await requireApiUser();
    if (errorResponse || !user) return errorResponse!;

    const body = createScheduleSchema.parse(await req.json());
    if (!isValidTimeZone(body.timezone)) {
      return NextResponse.json({ error: `Invalid timezone: ${body.timezone}` }, { status: 400 });
    }

    const [project, video, channel] = await Promise.all([
      prisma.project.findFirst({ where: { id: body.projectId, userId: user.id } }),
      prisma.videoAsset.findFirst({
        where: { id: body.videoAssetId, projectId: body.projectId, project: { userId: user.id } },
      }),
      prisma.youTubeChannel.findFirst({
        where: { id: body.youtubeChannelId, userId: user.id },
      }),
    ]);

    if (!project) {
      return NextResponse.json({ error: "Project not found." }, { status: 404 });
    }
    if (!video) {
      return NextResponse.json({ error: "Video asset not found in this project." }, { status: 404 });
    }
    if (!channel || channel.status === ChannelStatus.DISCONNECTED || channel.status === ChannelStatus.REVOKED) {
      return NextResponse.json(
        { error: "Selected YouTube channel is not connected or has revoked authorization." },
        { status: 400 }
      );
    }

    const scheduledForUtc = zonedWallTimeToUtc(body.localDateTime, body.timezone);
    const isImmediate = scheduledForUtc.getTime() <= Date.now() + 5000;

    const job = await prisma.scheduledPublishJob.create({
      data: {
        projectId: body.projectId,
        productId: body.productId || video.productId || null,
        videoAssetId: body.videoAssetId,
        youtubeChannelId: body.youtubeChannelId,
        title: body.title,
        description: body.description,
        tags: body.tags,
        youtubeCategoryId: body.youtubeCategoryId,
        visibility: body.visibility,
        useYouTubeNativeSchedule: body.useYouTubeNativeSchedule,
        scheduledForUtc,
        timezone: body.timezone,
        status: isImmediate ? JobStatus.PENDING : JobStatus.SCHEDULED,
      },
      include: {
        videoAsset: true,
        youtubeChannel: {
          select: { id: true, channelId: true, channelTitle: true, status: true },
        },
        product: { select: { id: true, name: true } },
      },
    });

    const bullJobId = await enqueuePublishJob(job.id, scheduledForUtc);
    if (bullJobId) {
      await prisma.scheduledPublishJob.update({
        where: { id: job.id },
        data: { bullJobId },
      });
    }

    return NextResponse.json({ job: { ...job, bullJobId } }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
