import "dotenv/config";
import { PrismaClient } from "@prisma/client";
import {
  importProject1Dataset,
  importProject2References,
  importProject3References,
} from "../src/lib/phase-loaders";

async function main() {
  const prisma = new PrismaClient();
  try {
    console.log("==> Importing Phase 1 (Project 1: pakistan-digital-marketing-intelligence)...");
    const p1 = await importProject1Dataset(prisma);
    console.log(
      `    Videos: ${p1.totalVideosInSource} found (${p1.videosInserted} newly inserted) from ${p1.videosFile}`
    );
    console.log(
      `    Comments: ${p1.totalCommentsInSource} found (${p1.commentsInserted} newly inserted) from ${p1.commentsFile}`
    );

    console.log("==> Importing Phase 2 (Project 2: Budget Optimizer references)...");
    const p2 = await importProject2References(prisma);
    console.log(`    Budget campaign refs upserted: ${p2.imported} (${p2.campaignFile ?? "not found"})`);

    console.log("==> Importing Phase 3 (Project 3: Audience Intelligence segments)...");
    const p3 = await importProject3References(prisma);
    console.log(`    Audience segment refs upserted: ${p3.imported} (${p3.tableBFile ?? "taxonomy"})`);

    console.log("==> Phase 1-3 import complete.");
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((err) => {
  console.error("Phase seed failed:", err);
  process.exit(1);
});
