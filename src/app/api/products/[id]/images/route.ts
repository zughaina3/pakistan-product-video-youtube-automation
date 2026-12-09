import { NextRequest, NextResponse } from "next/server";
import { ImageAngle } from "@prisma/client";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { handleApiError, requireApiUser } from "@/lib/api-utils";
import {
  buildStorageKey,
  getActiveStorageDriver,
  putObjectBuffer,
  validateUploadSpec,
} from "@/lib/storage";

const registerImageSchema = z.object({
  angle: z.nativeEnum(ImageAngle).default(ImageAngle.FRONT),
  label: z.string().trim().max(80).optional().nullable(),
  storageKey: z.string().min(1),
  storageDriver: z.enum(["r2", "local"]).optional(),
  mimeType: z.string().min(1),
  sizeBytes: z.number().int().positive(),
});

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { user, errorResponse } = await requireApiUser();
    if (errorResponse || !user) return errorResponse!;
    const { id: productId } = await context.params;

    const product = await prisma.product.findFirst({
      where: { id: productId, project: { userId: user.id } },
      include: { _count: { select: { images: true } } },
    });
    if (!product) {
      return NextResponse.json({ error: "Product not found." }, { status: 404 });
    }

    const contentType = req.headers.get("content-type") ?? "";
    const nextOrder = product._count.images;

    // Support both multipart form upload and JSON registration after presigned R2 PUT
    if (contentType.includes("multipart/form-data")) {
      const formData = await req.formData();
      const file = formData.get("file");
      const angleRaw = String(formData.get("angle") ?? "FRONT");
      const label = formData.get("label") ? String(formData.get("label")) : null;

      if (!(file instanceof File)) {
        return NextResponse.json({ error: "Image file is required." }, { status: 400 });
      }

      const check = validateUploadSpec({
        kind: "image",
        mimeType: file.type,
        sizeBytes: file.size,
      });
      if (!check.ok) {
        return NextResponse.json({ error: check.error }, { status: 400 });
      }

      const angle = (Object.values(ImageAngle) as string[]).includes(angleRaw)
        ? (angleRaw as ImageAngle)
        : ImageAngle.OTHER;

      const key = buildStorageKey({
        kind: "image",
        projectId: product.projectId,
        filename: file.name,
      });
      const buf = Buffer.from(await file.arrayBuffer());
      const stored = await putObjectBuffer({
        key,
        body: buf,
        mimeType: file.type,
      });

      const image = await prisma.productImage.create({
        data: {
          productId,
          angle,
          label,
          storageKey: stored.key,
          storageDriver: stored.driver,
          mimeType: file.type,
          sizeBytes: file.size,
          sortOrder: nextOrder,
        },
      });
      return NextResponse.json({ image }, { status: 201 });
    }

    const body = registerImageSchema.parse(await req.json());
    const check = validateUploadSpec({
      kind: "image",
      mimeType: body.mimeType,
      sizeBytes: body.sizeBytes,
    });
    if (!check.ok) {
      return NextResponse.json({ error: check.error }, { status: 400 });
    }

    const image = await prisma.productImage.create({
      data: {
        productId,
        angle: body.angle,
        label: body.label || null,
        storageKey: body.storageKey,
        storageDriver: body.storageDriver ?? getActiveStorageDriver(),
        mimeType: body.mimeType,
        sizeBytes: body.sizeBytes,
        sortOrder: nextOrder,
      },
    });

    return NextResponse.json({ image }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
