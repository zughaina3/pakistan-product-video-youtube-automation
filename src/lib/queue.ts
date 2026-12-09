import { Queue } from "bullmq";
import IORedis from "ioredis";
import { getEnvConfig } from "./env";

export const PUBLISH_QUEUE_NAME = "youtube-publish-queue";

let cachedQueue: Queue | null = null;
let cachedConnection: IORedis | null = null;

export function getRedisConnection(): IORedis | null {
  const cfg = getEnvConfig();
  if (!cfg.useBullMq) return null;
  if (!cachedConnection) {
    cachedConnection = new IORedis(cfg.redisUrl, {
      maxRetriesPerRequest: null,
      enableReadyCheck: false,
      lazyConnect: true,
      retryStrategy(times) {
        if (times > 2) return null;
        return Math.min(times * 250, 1000);
      },
    });
    cachedConnection.on("error", () => {
      // Errors handled gracefully by callers; durable DB poller remains active
    });
  }
  return cachedConnection;
}

export function getPublishQueue(): Queue | null {
  const cfg = getEnvConfig();
  if (!cfg.useBullMq) return null;
  const connection = getRedisConnection();
  if (!connection) return null;
  if (!cachedQueue) {
    cachedQueue = new Queue(PUBLISH_QUEUE_NAME, {
      connection,
      defaultJobOptions: {
        removeOnComplete: 100,
        removeOnFail: 200,
      },
    });
  }
  return cachedQueue;
}

/**
 * Enqueues a BullMQ delayed job when Redis is available.
 * If Redis is offline, returns null and the durable DB poller handles execution cleanly.
 */
export async function enqueuePublishJob(
  scheduledJobId: string,
  scheduledForUtc: Date
): Promise<string | null> {
  try {
    const queue = getPublishQueue();
    if (!queue) return null;
    const delay = Math.max(0, scheduledForUtc.getTime() - Date.now());
    const bullId = `publish-${scheduledJobId}`;

    // Remove existing delayed/waiting job with same ID before re-scheduling
    const existing = await queue.getJob(bullId);
    if (existing) {
      await existing.remove().catch(() => {});
    }

    const job = await queue.add(
      "publish-video",
      { scheduledJobId },
      {
        jobId: bullId,
        delay,
      }
    );
    return job.id ?? bullId;
  } catch {
    return null;
  }
}

export async function removeEnqueuedPublishJob(scheduledJobId: string): Promise<void> {
  try {
    const queue = getPublishQueue();
    if (!queue) return;
    const existing = await queue.getJob(`publish-${scheduledJobId}`);
    if (existing) {
      await existing.remove().catch(() => {});
    }
  } catch {
    // non-fatal
  }
}
