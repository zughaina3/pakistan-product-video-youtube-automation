import { NextResponse } from "next/server";
import { clearSessionCookie, getCurrentUser } from "@/lib/auth";
import { isGoogleOAuthConfigured, isR2Configured } from "@/lib/env";
import { getActiveStorageDriver } from "@/lib/storage";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ user: null }, { status: 401 });
  }
  return NextResponse.json({
    user,
    capabilities: {
      storageDriver: getActiveStorageDriver(),
      r2Configured: isR2Configured(),
      googleOAuthConfigured: isGoogleOAuthConfigured(),
    },
  });
}

export async function POST() {
  await clearSessionCookie();
  return NextResponse.json({ ok: true });
}
