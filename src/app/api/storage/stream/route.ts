import { NextRequest, NextResponse } from "next/server";
import { Readable } from "stream";
import { prisma } from "@/lib/prisma";
import { requireApiUser } from "@/lib/api-utils";
import { getObjectReadStream } from "@/lib/storage";

export async function GET(req: NextRequest) {
  const { user, errorResponse } = await requireApiUser();
  if (errorResponse || !user) return errorResponse!;

  const key = req.nextUrl.searchParams.get("key")?.trim();
  if (!key) {
    return NextResponse.json({ error: "Missing key parameter." }, { status: 400 });
  }

  // Verify user owns this asset (video, thumbnail, or product image)
  const [video, image] = await Promise.all([
    prisma.videoAsset.findFirst({
      where: {
        project: { userId: user.id },
        OR: [{ storageKey: key }, { thumbnailKey: key }],
      },
    }),
    prisma.productImage.findFirst({
      where: {
        storageKey: key,
        product: { project: { userId: user.id } },
      },
    }),
  ]);

  if (!video && !image) {
    return NextResponse.json({ error: "Asset not found or access denied." }, { status: 404 });
  }

  const driver = video
    ? video.storageDriver === "local"
      ? "local"
      : "r2"
    : image?.storageDriver === "local"
      ? "local"
      : "r2";

  const mimeType =
    video && video.storageKey === key
      ? video.mimeType
      : video && video.thumbnailKey === key
        ? video.thumbnailMimeType || "image/jpeg"
        : image?.mimeType || "application/octet-stream";

  try {
    const rangeHeader = req.headers.get("range");
    const obj = await getObjectReadStream({
      key,
      driver,
      rangeHeader,
    });

    const webStream = Readable.toWeb(obj.stream) as ReadableStream<Uint8Array>;
    const headers: Record<string, string> = {
      "Content-Type": obj.contentType || mimeType,
      "Accept-Ranges": "bytes",
      "Content-Length": String(obj.contentLength),
      "Cache-Control": "private, max-age=300",
    };

    if (obj.isPartial) {
      headers["Content-Range"] = `bytes ${obj.start}-${obj.end}/${obj.totalSize}`;
      return new NextResponse(webStream, { status: 206, headers });
    }

    return new NextResponse(webStream, { status: 200, headers });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to stream asset.";
    return NextResponse.json({ error: message }, { status: 404 });
  }
}
