import {
  S3Client,
  PutObjectCommand,
  GetObjectCommand,
  DeleteObjectCommand,
  HeadObjectCommand,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import fs from "fs";
import fsp from "fs/promises";
import path from "path";
import crypto from "crypto";
import { Readable } from "stream";
import {
  ALLOWED_IMAGE_MIME_TYPES,
  ALLOWED_VIDEO_MIME_TYPES,
  getEnvConfig,
  isR2Configured,
} from "./env";

const LOCAL_STORAGE_ROOT = path.resolve(process.cwd(), ".local-storage");

let cachedS3Client: S3Client | null = null;

export function getR2Client(): S3Client {
  if (cachedS3Client) return cachedS3Client;
  const cfg = getEnvConfig();
  if (!isR2Configured()) {
    throw new Error(
      "Cloudflare R2 credentials are not configured. Set R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, and R2_BUCKET_NAME, or set STORAGE_DRIVER=local for offline dev."
    );
  }
  cachedS3Client = new S3Client({
    region: "auto",
    endpoint: `https://${cfg.r2AccountId}.r2.cloudflarestorage.com`,
    credentials: {
      accessKeyId: cfg.r2AccessKeyId,
      secretAccessKey: cfg.r2SecretAccessKey,
    },
  });
  return cachedS3Client;
}

export function getActiveStorageDriver(): "r2" | "local" {
  const cfg = getEnvConfig();
  if (cfg.storageDriver === "local") return "local";
  return "r2";
}

export function sanitizeFilename(name: string): string {
  return name
    .replace(/[^a-zA-Z0-9._-]/g, "_")
    .replace(/_{2,}/g, "_")
    .slice(0, 100);
}

export function buildStorageKey(params: {
  kind: "video" | "image" | "thumbnail";
  projectId: string;
  filename: string;
}): string {
  const safeName = sanitizeFilename(params.filename || "asset");
  const unique = crypto.randomBytes(8).toString("hex");
  return `projects/${params.projectId}/${params.kind}s/${Date.now()}-${unique}-${safeName}`;
}

export function validateUploadSpec(params: {
  kind: "video" | "image" | "thumbnail";
  mimeType: string;
  sizeBytes: number;
}) {
  const cfg = getEnvConfig();
  if (params.kind === "video") {
    if (!(ALLOWED_VIDEO_MIME_TYPES as readonly string[]).includes(params.mimeType)) {
      return {
        ok: false as const,
        error: `Unsupported video format (${params.mimeType}). Allowed: MP4, MOV, WebM.`,
      };
    }
    if (params.sizeBytes <= 0 || params.sizeBytes > cfg.maxVideoBytes) {
      return {
        ok: false as const,
        error: `Video size must be between 1 byte and ${Math.round(cfg.maxVideoBytes / (1024 * 1024))} MB.`,
      };
    }
    return { ok: true as const };
  }

  if (!(ALLOWED_IMAGE_MIME_TYPES as readonly string[]).includes(params.mimeType)) {
    return {
      ok: false as const,
      error: `Unsupported image format (${params.mimeType}). Allowed: JPEG, PNG, WebP.`,
    };
  }
  if (params.sizeBytes <= 0 || params.sizeBytes > cfg.maxImageBytes) {
    return {
      ok: false as const,
      error: `Image size must be between 1 byte and ${Math.round(cfg.maxImageBytes / (1024 * 1024))} MB.`,
    };
  }
  return { ok: true as const };
}

function resolveLocalPath(key: string): string {
  const normalized = path.normalize(key).replace(/^(\.\.(\/|\\|$))+/, "");
  const full = path.resolve(LOCAL_STORAGE_ROOT, normalized);
  if (!full.startsWith(LOCAL_STORAGE_ROOT)) {
    throw new Error("Invalid storage key path");
  }
  return full;
}

export async function createPresignedPutTarget(params: {
  key: string;
  mimeType: string;
  sizeBytes: number;
}) {
  const driver = getActiveStorageDriver();
  if (driver === "local") {
    return {
      driver: "local" as const,
      method: "PUT" as const,
      uploadUrl: `/api/storage/local-upload?key=${encodeURIComponent(params.key)}`,
      headers: {
        "Content-Type": params.mimeType,
      },
    };
  }

  const cfg = getEnvConfig();
  const client = getR2Client();
  const command = new PutObjectCommand({
    Bucket: cfg.r2BucketName,
    Key: params.key,
    ContentType: params.mimeType,
    ContentLength: params.sizeBytes,
  });

  const uploadUrl = await getSignedUrl(client, command, { expiresIn: 900 });
  return {
    driver: "r2" as const,
    method: "PUT" as const,
    uploadUrl,
    headers: {
      "Content-Type": params.mimeType,
    },
  };
}

export async function putObjectBuffer(params: {
  key: string;
  body: Buffer;
  mimeType: string;
  driver?: "r2" | "local";
}) {
  const driver = params.driver ?? getActiveStorageDriver();
  if (driver === "local") {
    const dest = resolveLocalPath(params.key);
    await fsp.mkdir(path.dirname(dest), { recursive: true });
    await fsp.writeFile(dest, params.body);
    return { driver: "local" as const, key: params.key };
  }

  const cfg = getEnvConfig();
  const client = getR2Client();
  await client.send(
    new PutObjectCommand({
      Bucket: cfg.r2BucketName,
      Key: params.key,
      Body: params.body,
      ContentType: params.mimeType,
      ContentLength: params.body.byteLength,
    })
  );
  return { driver: "r2" as const, key: params.key };
}

export async function getObjectMetadata(key: string, driver?: "r2" | "local") {
  const active = driver ?? getActiveStorageDriver();
  if (active === "local") {
    const filePath = resolveLocalPath(key);
    const stat = await fsp.stat(filePath);
    return { sizeBytes: stat.size };
  }
  const cfg = getEnvConfig();
  const client = getR2Client();
  const head = await client.send(
    new HeadObjectCommand({
      Bucket: cfg.r2BucketName,
      Key: key,
    })
  );
  return {
    sizeBytes: head.ContentLength ?? 0,
    contentType: head.ContentType,
  };
}

export async function getObjectReadStream(params: {
  key: string;
  driver?: "r2" | "local";
  rangeHeader?: string | null;
}): Promise<{
  stream: Readable;
  contentLength: number;
  totalSize: number;
  start: number;
  end: number;
  isPartial: boolean;
  contentType?: string;
}> {
  const active = params.driver ?? getActiveStorageDriver();

  if (active === "local") {
    const filePath = resolveLocalPath(params.key);
    const stat = await fsp.stat(filePath);
    const totalSize = stat.size;
    if (params.rangeHeader && params.rangeHeader.startsWith("bytes=")) {
      const [rawStart, rawEnd] = params.rangeHeader.replace("bytes=", "").split("-");
      const start = Math.max(0, Number.parseInt(rawStart, 10) || 0);
      const end = rawEnd ? Math.min(totalSize - 1, Number.parseInt(rawEnd, 10)) : totalSize - 1;
      const chunkSize = Math.max(0, end - start + 1);
      return {
        stream: fs.createReadStream(filePath, { start, end }),
        contentLength: chunkSize,
        totalSize,
        start,
        end,
        isPartial: true,
      };
    }

    return {
      stream: fs.createReadStream(filePath),
      contentLength: totalSize,
      totalSize,
      start: 0,
      end: Math.max(0, totalSize - 1),
      isPartial: false,
    };
  }

  const cfg = getEnvConfig();
  const client = getR2Client();
  const head = await client.send(
    new HeadObjectCommand({
      Bucket: cfg.r2BucketName,
      Key: params.key,
    })
  );
  const totalSize = head.ContentLength ?? 0;

  let start = 0;
  let end = Math.max(0, totalSize - 1);
  let isPartial = false;
  let rangeArg: string | undefined;

  if (params.rangeHeader && params.rangeHeader.startsWith("bytes=") && totalSize > 0) {
    const [rawStart, rawEnd] = params.rangeHeader.replace("bytes=", "").split("-");
    start = Math.max(0, Number.parseInt(rawStart, 10) || 0);
    end = rawEnd ? Math.min(totalSize - 1, Number.parseInt(rawEnd, 10)) : totalSize - 1;
    rangeArg = `bytes=${start}-${end}`;
    isPartial = true;
  }

  const obj = await client.send(
    new GetObjectCommand({
      Bucket: cfg.r2BucketName,
      Key: params.key,
      ...(rangeArg ? { Range: rangeArg } : {}),
    })
  );

  if (!obj.Body) {
    throw new Error(`Object body missing for key: ${params.key}`);
  }

  const bodyStream =
    obj.Body instanceof Readable
      ? obj.Body
      : Readable.fromWeb(obj.Body.transformToWebStream() as unknown as import("stream/web").ReadableStream);

  return {
    stream: bodyStream,
    contentLength: obj.ContentLength ?? Math.max(0, end - start + 1),
    totalSize,
    start,
    end,
    isPartial,
    contentType: obj.ContentType ?? head.ContentType,
  };
}

export async function deleteStoredObject(key: string, driver?: "r2" | "local"): Promise<void> {
  const active = driver ?? getActiveStorageDriver();
  if (active === "local") {
    const filePath = resolveLocalPath(key);
    await fsp.rm(filePath, { force: true });
    return;
  }

  const cfg = getEnvConfig();
  const client = getR2Client();
  await client.send(
    new DeleteObjectCommand({
      Bucket: cfg.r2BucketName,
      Key: key,
    })
  );
}
