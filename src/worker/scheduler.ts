import "dotenv/config";
import { Worker } from "bullmq";
import { prisma } from "@/lib/prisma";
import { getEnvConfig } from "@/lib/env";
import { getRedisConnection, PUBLISH_QUEUE_NAME } from "@/lib/queue";
import { pollDuePublishJobs, processPublishJob } from "./publisher";

async function startWorker() {
  const cfg = getEnvConfig();
  console.log(
    `[Worker] Starting Automated YouTube Publishing Worker (poll interval: ${cfg.workerPollIntervalMs}ms, BullMQ: ${cfg.useBullMq})`
  );

  let bullWorker: Worker | null = null;

  if (cfg.useBullMq) {
    const conn = getRedisConnection();
    if (conn) {
      try {
        await conn.connect();
        await conn.ping();
        bullWorker = new Worker(
          PUBLISH_QUEUE_NAME,
          async (job) => {
            const { scheduledJobId } = job.data as { scheduledJobId: string };
            console.log(`[BullMQ] Processing job ${scheduledJobId}`);
            return processPublishJob(scheduledJobId);
          },
          {
            connection: conn,
            concurrency: 2,
          }
        );

        bullWorker.on("failed", (job, err) => {
          console.error(`[BullMQ] Job ${job?.id} error:`, err.message);
        });
        console.log("[Worker] BullMQ + Redis worker attached successfully.");
      } catch (err) {
        console.warn(
          "[Worker] Redis unavailable; continuing with durable PostgreSQL polling scheduler.",
          err instanceof Error ? err.message : ""
        );
      }
    }
  }

  let runningTick = false;

  const tick = async () => {
    if (runningTick) return;
    runningTick = true;
    try {
      const dueJobs = await pollDuePublishJobs();
      for (const due of dueJobs) {
        console.log(
          `[Scheduler] Due job found: ${due.id} ("${due.title}") scheduled for ${due.scheduledForUtc.toISOString()}`
        );
        const res = await processPublishJob(due.id);
        console.log(`[Scheduler] Job ${due.id} result: ${res.status}`, res.error ?? "");
      }
    } catch (err) {
      console.error("[Scheduler] Poll tick error:", err);
    } finally {
      runningTick = false;
    }
  };

  // Run immediately at boot, then at configured interval
  await tick();
  const interval = setInterval(tick, cfg.workerPollIntervalMs);

  const shutdown = async () => {
    console.log("[Worker] Shutting down gracefully...");
    clearInterval(interval);
    if (bullWorker) {
      await bullWorker.close();
    }
    await prisma.$disconnect();
    process.exit(0);
  };

  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);
}

startWorker().catch((err) => {
  console.error("[Worker] Fatal error:", err);
  process.exit(1);
});
