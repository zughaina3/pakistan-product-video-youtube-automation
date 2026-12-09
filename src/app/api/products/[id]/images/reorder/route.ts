import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { handleApiError, requireApiUser } from "@/lib/api-utils";

const reorderSchema = z.object({
  orderedIds: z.array(z.string().min(1)).min(1),
});

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { user, errorResponse } = await requireApiUser();
    if (errorResponse || !user) return errorResponse!;
    const { id: productId } = await context.params;

    const product = await prisma.product.findFirst({
      where: { id: productId, project: { userId: user.id } },
    });
    if (!product) {
      return NextResponse.json({ error: "Product not found." }, { status: 404 });
    }

    const { orderedIds } = reorderSchema.parse(await req.json());

    await prisma.$transaction(
      orderedIds.map((imageId, idx) =>
        prisma.productImage.updateMany({
          where: { id: imageId, productId },
          data: { sortOrder: idx },
        })
      )
    );

    const images = await prisma.productImage.findMany({
      where: { productId },
      orderBy: { sortOrder: "asc" },
    });

    return NextResponse.json({ images });
  } catch (err) {
    return handleApiError(err);
  }
}
