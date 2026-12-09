import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { handleApiError, requireApiUser } from "@/lib/api-utils";
import { getActiveStorageDriver, putObjectBuffer } from "@/lib/storage";

export async function PUT(req: NextRequest) {
  try {
    const { user, errorResponse } = await requireApiUser();
    if (errorResponse || !user) return errorResponse!;

    if (getActiveStorageDriver() !== "local") {
      return NextResponse.json(
        { error: "Local upload endpoint is disabled when STORAGE_DRIVER=r2." },
        { status: 403 }
      );
    }

    const key = req.nextUrl.searchParams.get("key") ?? "";
    if (!key.startsWith("projects/")) {
      return NextResponse.json({ error: "Invalid storage key." }, { status: 400 });
    }

    // Verify project ownership from key prefix projects/<projectId>/...
    const projectId = key.split("/")[1];
    const project = await prisma.project.findFirst({
      where: { id: projectId, userId: user.id },
    });
    if (!project) {
      return NextResponse.json({ error: "Forbidden storage key." }, { status: 403 });
    }

    const arrayBuf = await req.arrayBuffer();
    const mimeType = req.headers.get("content-type") || "application/octet-stream";

    await putObjectBuffer({
      key,
      body: Buffer.from(arrayBuf),
      mimeType,
      driver: "local",
    });

    return NextResponse.json({ ok: true, key, sizeBytes: arrayBuf.byteLength });
  } catch (err) {
    return handleApiError(err);
  }
}
