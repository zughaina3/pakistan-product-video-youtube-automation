import path from "path";

export const APP_TIMEZONE_DEFAULT = "Asia/Karachi";

export const SUPPORTED_TIMEZONES = [
  { value: "Asia/Karachi", label: "Asia/Karachi (PKT, UTC+5)" },
  { value: "UTC", label: "UTC (Coordinated Universal Time)" },
  { value: "Asia/Dubai", label: "Asia/Dubai (GST, UTC+4)" },
  { value: "Europe/London", label: "Europe/London (GMT/BST)" },
  { value: "America/New_York", label: "America/New_York (ET)" },
] as const;

export const ALLOWED_VIDEO_MIME_TYPES = [
  "video/mp4",
  "video/quicktime",
  "video/webm",
  "video/x-m4v",
] as const;

export const ALLOWED_IMAGE_MIME_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
] as const;

export function getEnvConfig() {
  const maxVideoMb = Number(process.env.MAX_VIDEO_SIZE_MB ?? "500");
  const maxImageMb = Number(process.env.MAX_IMAGE_SIZE_MB ?? "15");
  const storageDriver = (process.env.STORAGE_DRIVER ?? "r2").toLowerCase() === "local" ? "local" : "r2";

  return {
    appUrl: process.env.APP_URL ?? "http://localhost:3000",
    jwtSecret: process.env.JWT_SECRET ?? "dev-only-insecure-jwt-secret-change-in-production",
    tokenEncryptionKey:
      process.env.TOKEN_ENCRYPTION_KEY ??
      "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef",
    storageDriver,
    r2AccountId: process.env.R2_ACCOUNT_ID ?? "",
    r2AccessKeyId: process.env.R2_ACCESS_KEY_ID ?? "",
    r2SecretAccessKey: process.env.R2_SECRET_ACCESS_KEY ?? "",
    r2BucketName: process.env.R2_BUCKET_NAME ?? "phase4-product-videos",
    r2PublicBaseUrl: process.env.R2_PUBLIC_BASE_URL ?? "",
    maxVideoBytes: maxVideoMb * 1024 * 1024,
    maxImageBytes: maxImageMb * 1024 * 1024,
    googleClientId: process.env.GOOGLE_CLIENT_ID ?? "",
    googleClientSecret: process.env.GOOGLE_CLIENT_SECRET ?? "",
    googleRedirectUri:
      process.env.GOOGLE_REDIRECT_URI ??
      `${process.env.APP_URL ?? "http://localhost:3000"}/api/oauth/google/callback`,
    redisUrl: process.env.REDIS_URL ?? "redis://localhost:6379",
    useBullMq: (process.env.USE_BULLMQ ?? "true").toLowerCase() === "true",
    workerPollIntervalMs: Number(process.env.WORKER_POLL_INTERVAL_MS ?? "15000"),
    project1DataDir: path.resolve(
      process.cwd(),
      process.env.PROJECT1_DATA_DIR ?? "../Final Big Data Analysis Project/web_scrapping/data"
    ),
    project2DataDir: path.resolve(
      process.cwd(),
      process.env.PROJECT2_DATA_DIR ?? "../Final Big Data Analysis Project/project 2 big data/data/processed"
    ),
    project3DataDir: path.resolve(
      process.cwd(),
      process.env.PROJECT3_DATA_DIR ?? "../Final Big Data Analysis Project/project 3 big data"
    ),
  };
}

export function isR2Configured(): boolean {
  const cfg = getEnvConfig();
  return Boolean(
    cfg.r2AccountId &&
      cfg.r2AccessKeyId &&
      cfg.r2SecretAccessKey &&
      cfg.r2BucketName &&
      !cfg.r2AccountId.startsWith("your-")
  );
}

export function isGoogleOAuthConfigured(): boolean {
  const cfg = getEnvConfig();
  return Boolean(
    cfg.googleClientId &&
      cfg.googleClientSecret &&
      !cfg.googleClientId.startsWith("your-")
  );
}
