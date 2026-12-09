import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { ChannelStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { verifySignedState } from "@/lib/crypto";
import { getEnvConfig } from "@/lib/env";
import { exchangeCodeAndFetchChannel, OAUTH_STATE_COOKIE } from "@/lib/youtube";

export async function GET(req: NextRequest) {
  const cfg = getEnvConfig();
  const url = req.nextUrl;
  const error = url.searchParams.get("error");
  const code = url.searchParams.get("code");
  const stateRaw = url.searchParams.get("state");

  if (error) {
    return NextResponse.redirect(
      new URL(`/youtube?error=${encodeURIComponent(`Google OAuth error: ${error}`)}`, cfg.appUrl)
    );
  }

  if (!code || !stateRaw) {
    return NextResponse.redirect(
      new URL("/youtube?error=Missing+OAuth+authorization+code+or+state", cfg.appUrl)
    );
  }

  const cookieStore = await cookies();
  const expectedNonce = cookieStore.get(OAUTH_STATE_COOKIE)?.value;
  cookieStore.delete(OAUTH_STATE_COOKIE);

  const state = verifySignedState<{ userId: string; nonce: string; ts: string }>(stateRaw);
  if (!state || !expectedNonce || state.nonce !== expectedNonce) {
    return NextResponse.redirect(
      new URL("/youtube?error=Invalid+or+expired+OAuth+CSRF+state", cfg.appUrl)
    );
  }

  const ageMs = Date.now() - Number(state.ts);
  if (!Number.isFinite(ageMs) || ageMs > 15 * 60 * 1000) {
    return NextResponse.redirect(
      new URL("/youtube?error=OAuth+session+timed+out.+Please+retry.", cfg.appUrl)
    );
  }

  try {
    const channelData = await exchangeCodeAndFetchChannel(code);

    const existing = await prisma.youTubeChannel.findUnique({
      where: {
        userId_channelId: {
          userId: state.userId,
          channelId: channelData.channelId,
        },
      },
    });

    await prisma.youTubeChannel.upsert({
      where: {
        userId_channelId: {
          userId: state.userId,
          channelId: channelData.channelId,
        },
      },
      update: {
        googleAccountEmail: channelData.googleAccountEmail,
        channelTitle: channelData.channelTitle,
        channelHandle: channelData.channelHandle,
        thumbnailUrl: channelData.thumbnailUrl,
        subscriberCount: channelData.subscriberCount,
        scopes: channelData.scopes,
        accessTokenEncrypted: channelData.accessTokenEncrypted,
        // Preserve existing refresh token if Google omits it on re-consent
        ...(channelData.refreshTokenEncrypted
          ? { refreshTokenEncrypted: channelData.refreshTokenEncrypted }
          : existing?.refreshTokenEncrypted
            ? {}
            : { refreshTokenEncrypted: null }),
        tokenExpiresAt: channelData.tokenExpiresAt,
        status: ChannelStatus.CONNECTED,
        lastError: null,
        lastRefreshedAt: new Date(),
      },
      create: {
        userId: state.userId,
        googleAccountEmail: channelData.googleAccountEmail,
        channelId: channelData.channelId,
        channelTitle: channelData.channelTitle,
        channelHandle: channelData.channelHandle,
        thumbnailUrl: channelData.thumbnailUrl,
        subscriberCount: channelData.subscriberCount,
        scopes: channelData.scopes,
        accessTokenEncrypted: channelData.accessTokenEncrypted,
        refreshTokenEncrypted: channelData.refreshTokenEncrypted,
        tokenExpiresAt: channelData.tokenExpiresAt,
        status: ChannelStatus.CONNECTED,
        lastRefreshedAt: new Date(),
      },
    });

    return NextResponse.redirect(
      new URL(
        `/youtube?connected=${encodeURIComponent(channelData.channelTitle)}`,
        cfg.appUrl
      )
    );
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Failed to connect YouTube channel.";
    return NextResponse.redirect(
      new URL(`/youtube?error=${encodeURIComponent(msg)}`, cfg.appUrl)
    );
  }
}
