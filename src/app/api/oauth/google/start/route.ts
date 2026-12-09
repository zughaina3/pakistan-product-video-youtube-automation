import crypto from "crypto";
import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { getCurrentUser } from "@/lib/auth";
import { createSignedState } from "@/lib/crypto";
import { getEnvConfig, isGoogleOAuthConfigured } from "@/lib/env";
import { generateGoogleAuthUrl, OAUTH_STATE_COOKIE } from "@/lib/youtube";

export async function GET() {
  const user = await getCurrentUser();
  const cfg = getEnvConfig();

  if (!user) {
    return NextResponse.redirect(new URL("/login", cfg.appUrl));
  }

  if (!isGoogleOAuthConfigured()) {
    return NextResponse.redirect(
      new URL(
        "/youtube?error=" +
          encodeURIComponent(
            "Google OAuth 2.0 is not configured yet. Add GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET to .env."
          ),
        cfg.appUrl
      )
    );
  }

  const nonce = crypto.randomBytes(16).toString("hex");
  const state = createSignedState({
    userId: user.id,
    nonce,
    ts: String(Date.now()),
  });

  const cookieStore = await cookies();
  cookieStore.set(OAUTH_STATE_COOKIE, nonce, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 600,
  });

  const authUrl = generateGoogleAuthUrl(state);
  return NextResponse.redirect(authUrl);
}
