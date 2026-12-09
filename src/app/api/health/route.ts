import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { isGoogleOAuthConfigured, isR2Configured } from "@/lib/env";
import { getActiveStorageDriver } from "@/lib/storage";

export async function GET() {
  try {
    await prisma.$queryRaw`SELECT 1`;
    return NextResponse.json({
      status: "ok",
      database: "connected",
      storageDriver: getActiveStorageDriver(),
      r2Configured: isR2Configured(),
      googleOAuthConfigured: isGoogleOAuthConfigured(),
      timestamp: new Date().toISOString(),
    });
  } catch (err) {
    return NextResponse.json(
      {
        status: "degraded",
        database: "unreachable",
        error: err instanceof Error ? err.message : "DB error",
      },
      { status: 503 }
    );
  }
}
