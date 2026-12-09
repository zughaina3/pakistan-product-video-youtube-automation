import crypto from "crypto";
import { JobStatus, PublishOutcome } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { uploadAssetToYouTube } from "@/lib/youtube";

function isTransientError(message: string): boolean {
  return /ECONNRESET|ETIMEDOUT|ENOTFOUND|EAI_AGAIN|429|500|502|503|504|rateLimitExceeded|backendError|socket hang up/i.test(
    message
  );
}

/**
 * Acquires an atomic DB lease lock on a ScheduledPublishJob and uploads the video
 * from Cloudflare R2 (or configured storage driver) to YouTube via YouTube Data API v3.
 * Safe against duplicate execution across BullMQ workers and DB pollers.
 */
export async function processPublishJob(
  jobId: string,
  options?: { allowFailedRetry?: boolean }
): Promise<{ executed: boolean; status: JobStatus | "SKIPPED"; error?: string }> {
  const lockToken = crypto.randomUUID();
  const allowedStatuses: JobStatus[] = options?.allowFailedRetry
    ? [JobStatus.SCHEDULED, JobStatus.PENDING, JobStatus.FAILED]
    : [JobStatus.SCHEDULED, JobStatus.PENDING];

  // Atomic idempotent lock acquisition
  const acquired = await prisma.scheduledPublishJob.updateMany({
    where: {
      id: jobId,
      status: { in: allowedStatuses },
      lockToken: null,
    },
    data: {
      status: JobStatus.PROCESSING,
      lockToken,
      lockedAt: new Date(),
      attempts: { increment: 1 },
      lastError: null,
    },
  });

  if (acquired.count === 0) {
    return { executed: false, status: "SKIPPED" };
  }

  const job = await prisma.scheduledPublishJob.findUnique({
    where: { id: jobId },
    include: {
      videoAsset: true,
      youtubeChannel: true,
    },
  });

  if (!job) {
    return { executed: false, status: "SKIPPED" };
  }

  const attemptNum = job.attempts;

  await prisma.publishLog.create({
    data: {
      jobId: job.id,
      attempt: attemptNum,
      outcome: PublishOutcome.STARTED,
      message: `Worker acquired lock and started upload to channel "${job.youtubeChannel.channelTitle}".`,
      detailsJson: {
        storageDriver: job.videoAsset.storageDriver,
        storageKey: job.videoAsset.storageKey,
        scheduledForUtc: job.scheduledForUtc.toISOString(),
        timezone: job.timezone,
      },
    },
  });

  try {
    const publishAtIso =
      job.useYouTubeNativeSchedule && job.scheduledForUtc.getTime() > Date.now() + 60_000
        ? job.scheduledForUtc.toISOString()
        : undefined;

    const result = await uploadAssetToYouTube({
      channel: job.youtubeChannel,
      videoStorageKey: job.videoAsset.storageKey,
      videoStorageDriver: job.videoAsset.storageDriver === "local" ? "local" : "r2",
      videoMimeType: job.videoAsset.mimeType,
      thumbnailKey: job.videoAsset.thumbnailKey,
      thumbnailMimeType: job.videoAsset.thumbnailMimeType,
      title: job.title,
      description: job.description,
      tags: job.tags,
      categoryId: job.youtubeCategoryId,
      visibility: job.visibility,
      publishAtIso,
    });

    if (result.tokenRefreshed) {
      await prisma.publishLog.create({
        data: {
          jobId: job.id,
          attempt: attemptNum,
          outcome: PublishOutcome.TOKEN_REFRESHED,
          message: "Google OAuth access token automatically refreshed before upload.",
        },
      });
    }

    await prisma.publishLog.create({
      data: {
        jobId: job.id,
        attempt: attemptNum,
        outcome: PublishOutcome.UPLOADED,
        message: `Uploaded video to YouTube (${result.youtubeVideoId}).`,
        detailsJson: {
          youtubeVideoId: result.youtubeVideoId,
          youtubeWatchUrl: result.youtubeWatchUrl,
        },
      },
    });

    if (result.thumbnailApplied) {
      await prisma.publishLog.create({
        data: {
          jobId: job.id,
          attempt: attemptNum,
          outcome: PublishOutcome.THUMBNAIL_SET,
          message: "Custom thumbnail applied via YouTube thumbnails.set.",
        },
      });
    } else if (result.thumbnailWarning) {
      await prisma.publishLog.create({
        data: {
          jobId: job.id,
          attempt: attemptNum,
          outcome: PublishOutcome.UPLOADED,
          message: result.thumbnailWarning,
        },
      });
    }

    const publishedAt = new Date();
    await prisma.scheduledPublishJob.update({
      where: { id: job.id },
      data: {
        status: JobStatus.PUBLISHED,
        youtubeVideoId: result.youtubeVideoId,
        youtubeWatchUrl: result.youtubeWatchUrl,
        publishedAt,
        lockToken: null,
        lockedAt: null,
        nextRetryAt: null,
        lastError: null,
      },
    });

    await prisma.publishLog.create({
      data: {
        jobId: job.id,
        attempt: attemptNum,
        outcome: PublishOutcome.SUCCEEDED,
        message: `Publish complete: ${result.youtubeWatchUrl}`,
      },
    });

    return { executed: true, status: JobStatus.PUBLISHED };
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown upload error";
    const canRetry = isTransientError(message) && attemptNum < job.maxAttempts;

    if (canRetry) {
      const backoffMs = Math.pow(2, attemptNum) * 60_000;
      const nextRetryAt = new Date(Date.now() + backoffMs);

      await prisma.scheduledPublishJob.update({
        where: { id: job.id },
        data: {
          status: JobStatus.PENDING,
          lockToken: null,
          lockedAt: null,
          nextRetryAt,
          lastError: message,
        },
      });

      await prisma.publishLog.create({
        data: {
          jobId: job.id,
          attempt: attemptNum,
          outcome: PublishOutcome.RETRY_SCHEDULED,
          message: `Transient failure: ${message}. Retry #${attemptNum + 1} scheduled at ${nextRetryAt.toISOString()}.`,
        },
      });

      return { executed: true, status: JobStatus.PENDING, error: message };
    }

    await prisma.scheduledPublishJob.update({
      where: { id: job.id },
      data: {
        status: JobStatus.FAILED,
        lockToken: null,
        lockedAt: null,
        nextRetryAt: null,
        lastError: message,
      },
    });

    await prisma.publishLog.create({
      data: {
        jobId: job.id,
        attempt: attemptNum,
        outcome: PublishOutcome.FAILED,
        message: `Upload failed permanently: ${message}`,
      },
    });

    return { executed: true, status: JobStatus.FAILED, error: message };
  }
}

/**
 * Recovers stale PROCESSING locks older than 15 minutes (e.g., if a worker crashed mid-upload)
 * and returns all due jobs ready for execution.
 */
export async function pollDuePublishJobs() {
  const now = new Date();
  const staleCutoff = new Date(now.getTime() - 15 * 60 * 1000);

  await prisma.scheduledPublishJob.updateMany({
    where: {
      status: JobStatus.PROCESSING,
      lockedAt: { lt: staleCutoff },
    },
    data: {
      status: JobStatus.PENDING,
      lockToken: null,
      lockedAt: null,
      lastError: "Recovered stale worker lock after 15 minutes.",
    },
  });

  return prisma.scheduledPublishJob.findMany({
    where: {
      lockToken: null,
      OR: [
        {
          status: JobStatus.SCHEDULED,
          scheduledForUtc: { lte: now },
        },
        {
          status: JobStatus.PENDING,
          OR: [{ nextRetryAt: null }, { nextRetryAt: { lte: now } }],
        },
      ],
    },
    orderBy: { scheduledForUtc: "asc" },
    take: 25,
  });
}
