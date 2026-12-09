import { google } from "googleapis";
import { ChannelStatus, VisibilityStatus, YouTubeChannel } from "@prisma/client";
import { prisma } from "./prisma";
import { getEnvConfig, isGoogleOAuthConfigured } from "./env";
import { decryptSecret, encryptSecret } from "./crypto";
import { getObjectReadStream } from "./storage";

export const OAUTH_STATE_COOKIE = "p4_google_oauth_state";

export const YOUTUBE_OAUTH_SCOPES = [
  "https://www.googleapis.com/auth/youtube.upload",
  "https://www.googleapis.com/auth/youtube.readonly",
  "https://www.googleapis.com/auth/userinfo.email",
];

export function createOAuth2Client() {
  const cfg = getEnvConfig();
  if (!isGoogleOAuthConfigured()) {
    throw new Error(
      "Google OAuth 2.0 is not configured. Set GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, and GOOGLE_REDIRECT_URI in .env."
    );
  }
  return new google.auth.OAuth2(
    cfg.googleClientId,
    cfg.googleClientSecret,
    cfg.googleRedirectUri
  );
}

export function generateGoogleAuthUrl(state: string): string {
  const oauth2Client = createOAuth2Client();
  return oauth2Client.generateAuthUrl({
    access_type: "offline",
    prompt: "consent",
    include_granted_scopes: true,
    scope: YOUTUBE_OAUTH_SCOPES,
    state,
  });
}

export async function exchangeCodeAndFetchChannel(code: string) {
  const oauth2Client = createOAuth2Client();
  const { tokens } = await oauth2Client.getToken(code);
  if (!tokens.access_token) {
    throw new Error("Google OAuth did not return an access_token.");
  }
  oauth2Client.setCredentials(tokens);

  const oauth2Api = google.oauth2({ version: "v2", auth: oauth2Client });
  let googleEmail: string | null = null;
  try {
    const userInfo = await oauth2Api.userinfo.get();
    googleEmail = userInfo.data.email ?? null;
  } catch {
    // non-fatal
  }

  const youtube = google.youtube({ version: "v3", auth: oauth2Client });
  const channelsRes = await youtube.channels.list({
    part: ["snippet", "statistics"],
    mine: true,
  });

  const channel = channelsRes.data.items?.[0];
  if (!channel || !channel.id) {
    throw new Error(
      "No YouTube channel found on this Google account. Please create a YouTube channel first and retry."
    );
  }

  return {
    googleAccountEmail: googleEmail,
    channelId: channel.id,
    channelTitle: channel.snippet?.title ?? "Untitled Channel",
    channelHandle: channel.snippet?.customUrl ?? null,
    thumbnailUrl:
      channel.snippet?.thumbnails?.medium?.url ??
      channel.snippet?.thumbnails?.default?.url ??
      null,
    subscriberCount: channel.statistics?.subscriberCount ?? null,
    scopes: tokens.scope ? tokens.scope.split(" ") : YOUTUBE_OAUTH_SCOPES,
    accessTokenEncrypted: encryptSecret(tokens.access_token),
    refreshTokenEncrypted: tokens.refresh_token ? encryptSecret(tokens.refresh_token) : null,
    tokenExpiresAt: tokens.expiry_date ? new Date(tokens.expiry_date) : null,
  };
}

/**
 * Ensures the channel has a fresh, non-expired Google OAuth access token.
 * Automatically refreshes using the encrypted refresh token and rotates stored tokens.
 */
export async function ensureValidYouTubeAuth(channel: YouTubeChannel) {
  if (channel.status === ChannelStatus.DISCONNECTED) {
    throw new Error(`YouTube channel "${channel.channelTitle}" is disconnected.`);
  }

  const oauth2Client = createOAuth2Client();
  const accessToken = decryptSecret(channel.accessTokenEncrypted);
  const refreshToken = channel.refreshTokenEncrypted
    ? decryptSecret(channel.refreshTokenEncrypted)
    : undefined;

  oauth2Client.setCredentials({
    access_token: accessToken,
    refresh_token: refreshToken,
    expiry_date: channel.tokenExpiresAt?.getTime(),
  });

  const expiresSoon =
    !channel.tokenExpiresAt || channel.tokenExpiresAt.getTime() - Date.now() < 5 * 60 * 1000;

  let tokenRefreshed = false;

  if (expiresSoon) {
    if (!refreshToken) {
      await prisma.youTubeChannel.update({
        where: { id: channel.id },
        data: {
          status: ChannelStatus.EXPIRED,
          lastError: "Access token expired and no refresh token is stored. Reconnect Google OAuth.",
        },
      });
      throw new Error(
        `YouTube OAuth token for "${channel.channelTitle}" expired and has no refresh token. Please reconnect.`
      );
    }

    try {
      const { credentials } = await oauth2Client.refreshAccessToken();
      if (!credentials.access_token) {
        throw new Error("Empty access_token returned during refresh");
      }
      oauth2Client.setCredentials(credentials);
      await prisma.youTubeChannel.update({
        where: { id: channel.id },
        data: {
          accessTokenEncrypted: encryptSecret(credentials.access_token),
          ...(credentials.refresh_token
            ? { refreshTokenEncrypted: encryptSecret(credentials.refresh_token) }
            : {}),
          tokenExpiresAt: credentials.expiry_date ? new Date(credentials.expiry_date) : null,
          status: ChannelStatus.CONNECTED,
          lastError: null,
          lastRefreshedAt: new Date(),
        },
      });
      tokenRefreshed = true;
    } catch (err) {
      const msg = err instanceof Error ? err.message : "OAuth refresh failed";
      const isRevoked = /invalid_grant|revoked|unauthorized/i.test(msg);
      await prisma.youTubeChannel.update({
        where: { id: channel.id },
        data: {
          status: isRevoked ? ChannelStatus.REVOKED : ChannelStatus.EXPIRED,
          lastError: msg,
        },
      });
      throw new Error(`YouTube OAuth refresh failed (${channel.channelTitle}): ${msg}`);
    }
  }

  return { oauth2Client, tokenRefreshed };
}

export function mapVisibilityToYouTube(v: VisibilityStatus): "private" | "unlisted" | "public" {
  switch (v) {
    case VisibilityStatus.PUBLIC:
      return "public";
    case VisibilityStatus.UNLISTED:
      return "unlisted";
    case VisibilityStatus.PRIVATE:
    default:
      return "private";
  }
}

export async function uploadAssetToYouTube(params: {
  channel: YouTubeChannel;
  videoStorageKey: string;
  videoStorageDriver: "r2" | "local";
  videoMimeType: string;
  thumbnailKey?: string | null;
  thumbnailMimeType?: string | null;
  title: string;
  description: string;
  tags: string[];
  categoryId: string;
  visibility: VisibilityStatus;
  publishAtIso?: string;
}) {
  const { oauth2Client, tokenRefreshed } = await ensureValidYouTubeAuth(params.channel);
  const youtube = google.youtube({ version: "v3", auth: oauth2Client });

  const videoObj = await getObjectReadStream({
    key: params.videoStorageKey,
    driver: params.videoStorageDriver,
  });

  const privacyStatus = params.publishAtIso
    ? "private"
    : mapVisibilityToYouTube(params.visibility);

  const insertRes = await youtube.videos.insert({
    part: ["snippet", "status"],
    requestBody: {
      snippet: {
        title: params.title.slice(0, 100),
        description: params.description.slice(0, 5000),
        tags: params.tags.slice(0, 30),
        categoryId: params.categoryId || "26",
      },
      status: {
        privacyStatus,
        selfDeclaredMadeForKids: false,
        ...(params.publishAtIso ? { publishAt: params.publishAtIso } : {}),
      },
    },
    media: {
      mimeType: params.videoMimeType,
      body: videoObj.stream,
    },
  });

  const youtubeVideoId = insertRes.data.id;
  if (!youtubeVideoId) {
    throw new Error("YouTube Data API videos.insert did not return a video ID.");
  }

  let thumbnailApplied = false;
  let thumbnailWarning: string | null = null;

  if (params.thumbnailKey) {
    try {
      const thumbObj = await getObjectReadStream({
        key: params.thumbnailKey,
        driver: params.videoStorageDriver,
      });
      await youtube.thumbnails.set({
        videoId: youtubeVideoId,
        media: {
          mimeType: params.thumbnailMimeType || "image/jpeg",
          body: thumbObj.stream,
        },
      });
      thumbnailApplied = true;
    } catch (err) {
      thumbnailWarning =
        err instanceof Error
          ? `Video uploaded, but thumbnail upload skipped: ${err.message}`
          : "Video uploaded, but custom thumbnail upload failed.";
    }
  }

  return {
    youtubeVideoId,
    youtubeWatchUrl: `https://www.youtube.com/watch?v=${youtubeVideoId}`,
    tokenRefreshed,
    thumbnailApplied,
    thumbnailWarning,
  };
}
