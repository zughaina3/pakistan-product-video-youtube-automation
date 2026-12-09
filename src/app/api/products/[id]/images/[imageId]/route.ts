import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { handleApiError, requireApiUser } from "@/lib/api-utils";
import { deleteStoredObject } from "@/lib/storage";

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string; imageId: string }> }
) {
  try {
    const { user, errorResponse } = await requireApiUser();
    if (errorResponse || !user) return errorResponse!;
    const { id: productId, imageId } = await context.params;

    const image = await prisma.productImage.findFirst({
      where: {
        id: imageId,
        productId,
        product: { project: { userId: user.id } },
      },
    });
    if (!image) {
      return NextResponse.json({ error: "Product image not found." }, { status: 404 });
    }

    await deleteStoredObject(
      image.storageKey,
      image.storageDriver === "local" ? "local" : "r2"
    ).catch(() => {});

    await prisma.productImage.delete({ where: { id: imageId } });
    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}
