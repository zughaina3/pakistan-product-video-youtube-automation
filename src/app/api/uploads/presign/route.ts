import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { handleApiError, requireApiUser } from "@/lib/api-utils";
import {
  buildStorageKey,
  createPresignedPutTarget,
  validateUploadSpec,
} from "@/lib/storage";

const presignSchema = z.object({
  projectId: z.string().min(1),
  kind: z.enum(["video", "image", "thumbnail"]),
  filename: z.string().min(1).max(200),
  mimeType: z.string().min(1).max(120),
  sizeBytes: z.number().int().positive(),
});

export async function POST(req: NextRequest) {
  try {
    const { user, errorResponse } = await requireApiUser();
    if (errorResponse || !user) return errorResponse!;

    const body = presignSchema.parse(await req.json());
    const project = await prisma.project.findFirst({
      where: { id: body.projectId, userId: user.id },
    });
    if (!project) {
      return NextResponse.json({ error: "Project not found." }, { status: 404 });
    }

    const validation = validateUploadSpec({
      kind: body.kind,
      mimeType: body.mimeType,
      sizeBytes: body.sizeBytes,
    });
    if (!validation.ok) {
      return NextResponse.json({ error: validation.error }, { status: 400 });
    }

    const key = buildStorageKey({
      kind: body.kind,
      projectId: body.projectId,
      filename: body.filename,
    });

    const target = await createPresignedPutTarget({
      key,
      mimeType: body.mimeType,
      sizeBytes: body.sizeBytes,
    });

    return NextResponse.json({
      key,
      driver: target.driver,
      method: target.method,
      uploadUrl: target.uploadUrl,
      headers: target.headers,
    });
  } catch (err) {
    return handleApiError(err);
  }
}
