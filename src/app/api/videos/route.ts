import { NextRequest, NextResponse } from "next/server";
import { VisibilityStatus } from "@prisma/client";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { handleApiError, requireApiUser } from "@/lib/api-utils";
import {
  buildStorageKey,
  getActiveStorageDriver,
  putObjectBuffer,
  validateUploadSpec,
} from "@/lib/storage";

const registerVideoSchema = z.object({
  projectId: z.string().min(1),
  productId: z.string().trim().optional().nullable(),
  title: z.string().trim().min(2).max(100),
  description: z.string().trim().max(5000).default(""),
  tags: z.array(z.string().trim().min(1).max(40)).max(30).default([]),
  youtubeCategoryId: z.string().trim().max(10).default("26"),
  visibility: z.nativeEnum(VisibilityStatus).default(VisibilityStatus.PRIVATE),
  originalFilename: z.string().min(1).max(200),
  mimeType: z.string().min(1).max(100),
  sizeBytes: z.number().int().positive(),
  durationSeconds: z.number().int().positive().optional().nullable(),
  storageKey: z.string().min(1),
  storageDriver: z.enum(["r2", "local"]).optional(),
  thumbnailKey: z.string().optional().nullable(),
  thumbnailMimeType: z.string().optional().nullable(),
});

export async function GET(req: NextRequest) {
  try {
    const { user, errorResponse } = await requireApiUser();
    if (errorResponse || !user) return errorResponse!;

    const projectId = req.nextUrl.searchParams.get("projectId")?.trim();
    const productId = req.nextUrl.searchParams.get("productId")?.trim();

    const videos = await prisma.videoAsset.findMany({
      where: {
        project: { userId: user.id },
        ...(projectId ? { projectId } : {}),
        ...(productId ? { productId } : {}),
      },
      orderBy: { createdAt: "desc" },
      include: {
        product: {
          select: { id: true, name: true, sku: true, category: true, targetPricePkr: true },
        },
        _count: {
          select: { scheduledJobs: true },
        },
      },
    });

    return NextResponse.json({ videos });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const { user, errorResponse } = await requireApiUser();
    if (errorResponse || !user) return errorResponse!;

    const contentType = req.headers.get("content-type") ?? "";

    // Optional server-validated multipart fallback upload
    if (contentType.includes("multipart/form-data")) {
      const formData = await req.formData();
      const file = formData.get("file");
      const projectId = String(formData.get("projectId") ?? "");
      const productId = formData.get("productId") ? String(formData.get("productId")) : null;
      const title = String(formData.get("title") ?? "").trim();
      const description = String(formData.get("description") ?? "");
      const tagsRaw = String(formData.get("tags") ?? "");
      const visibilityRaw = String(formData.get("visibility") ?? "PRIVATE");

      if (!(file instanceof File)) {
        return NextResponse.json({ error: "Video file is required." }, { status: 400 });
      }
      const project = await prisma.project.findFirst({
        where: { id: projectId, userId: user.id },
      });
      if (!project) {
        return NextResponse.json({ error: "Project not found." }, { status: 404 });
      }

      const check = validateUploadSpec({
        kind: "video",
        mimeType: file.type,
        sizeBytes: file.size,
      });
      if (!check.ok) {
        return NextResponse.json({ error: check.error }, { status: 400 });
      }

      const key = buildStorageKey({
        kind: "video",
        projectId,
        filename: file.name,
      });
      const stored = await putObjectBuffer({
        key,
        body: Buffer.from(await file.arrayBuffer()),
        mimeType: file.type,
      });

      const tags = tagsRaw
        .split(",")
        .map((t) => t.trim())
        .filter(Boolean)
        .slice(0, 30);

      const visibility = (Object.values(VisibilityStatus) as string[]).includes(visibilityRaw)
        ? (visibilityRaw as VisibilityStatus)
        : VisibilityStatus.PRIVATE;

      const video = await prisma.videoAsset.create({
        data: {
          projectId,
          productId: productId || null,
          title: title || file.name,
          description,
          tags,
          visibility,
          originalFilename: file.name,
          mimeType: file.type,
          sizeBytes: file.size,
          storageKey: stored.key,
          storageDriver: stored.driver,
        },
        include: {
          product: { select: { id: true, name: true, sku: true } },
        },
      });

      return NextResponse.json({ video }, { status: 201 });
    }

    const body = registerVideoSchema.parse(await req.json());
    const project = await prisma.project.findFirst({
      where: { id: body.projectId, userId: user.id },
    });
    if (!project) {
      return NextResponse.json({ error: "Project not found." }, { status: 404 });
    }

    const check = validateUploadSpec({
      kind: "video",
      mimeType: body.mimeType,
      sizeBytes: body.sizeBytes,
    });
    if (!check.ok) {
      return NextResponse.json({ error: check.error }, { status: 400 });
    }

    if (body.productId) {
      const product = await prisma.product.findFirst({
        where: { id: body.productId, projectId: body.projectId },
      });
      if (!product) {
        return NextResponse.json(
          { error: "Product does not belong to this project." },
          { status: 400 }
        );
      }
    }

    const video = await prisma.videoAsset.create({
      data: {
        projectId: body.projectId,
        productId: body.productId || null,
        title: body.title,
        description: body.description,
        tags: body.tags,
        youtubeCategoryId: body.youtubeCategoryId,
        visibility: body.visibility,
        originalFilename: body.originalFilename,
        mimeType: body.mimeType,
        sizeBytes: body.sizeBytes,
        durationSeconds: body.durationSeconds ?? null,
        storageKey: body.storageKey,
        storageDriver: body.storageDriver ?? getActiveStorageDriver(),
        thumbnailKey: body.thumbnailKey || null,
        thumbnailMimeType: body.thumbnailMimeType || null,
      },
      include: {
        product: { select: { id: true, name: true, sku: true } },
      },
    });

    return NextResponse.json({ video }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
