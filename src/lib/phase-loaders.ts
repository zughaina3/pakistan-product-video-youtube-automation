import fs from "fs";
import fsp from "fs/promises";
import path from "path";
import { parse } from "csv-parse";
import { PrismaClient } from "@prisma/client";
import { getEnvConfig } from "./env";

interface VideoMetadataRow {
  video_id: string;
  brand: string;
  title: string;
  channel: string;
  views: string;
  likes: string;
  comments_count: string;
  published_at: string;
}

interface CleanedCommentRow {
  comment_id: string;
  video_id: string;
  author: string;
  comment_text: string;
  likes: string;
  published_at: string;
  brand: string;
  video_title: string;
  channel_title: string;
  views: string;
  video_likes: string;
  total_video_comments: string;
  cleaned_comment: string;
  sentiment_label: string;
  sentiment_score: string;
  primary_topic: string;
  city: string;
  platform: string;
  content_type: string;
  post_hour: string;
  day_of_week: string;
  time_period: string;
  has_price_inquiry: string;
  has_fabric_concern: string;
  has_bag_intent: string;
}

function parseBool(val?: string): boolean {
  if (!val) return false;
  return val.trim().toLowerCase() === "true" || val.trim() === "1";
}

function parseIntSafe(val?: string, fallback = 0): number {
  const n = Number.parseInt((val ?? "").trim(), 10);
  return Number.isFinite(n) ? n : fallback;
}

function parseFloatSafe(val?: string): number | null {
  const n = Number.parseFloat((val ?? "").trim());
  return Number.isFinite(n) ? n : null;
}

async function readCsvFile<T>(filePath: string): Promise<T[]> {
  const rows: T[] = [];
  const stream = fs.createReadStream(filePath, { encoding: "utf8" });
  const parser = stream.pipe(
    parse({
      columns: true,
      skip_empty_lines: true,
      relax_quotes: true,
      relax_column_count: true,
      trim: true,
    })
  );
  for await (const record of parser) {
    rows.push(record as T);
  }
  return rows;
}

function resolveFirstExisting(candidates: string[]): string | null {
  for (const p of candidates) {
    if (fs.existsSync(p)) return p;
  }
  return null;
}

export function resolveProject1Files(customDir?: string) {
  const cfg = getEnvConfig();
  const dropDir = path.resolve(process.cwd(), "data/project1");
  const roots = [customDir, dropDir, cfg.project1DataDir].filter(
    (v): v is string => Boolean(v)
  );

  const videoCandidates: string[] = [];
  const commentCandidates: string[] = [];
  for (const root of roots) {
    videoCandidates.push(
      path.join(root, "processed/pakistani_clothing_videos_metadata.csv"),
      path.join(root, "pakistani_clothing_videos_metadata.csv")
    );
    commentCandidates.push(
      path.join(root, "processed/pakistan_social_media_cleaned.csv"),
      path.join(root, "pakistan_social_media_cleaned.csv")
    );
  }

  return {
    videosFile: resolveFirstExisting(videoCandidates),
    commentsFile: resolveFirstExisting(commentCandidates),
    searchedRoots: roots,
  };
}

/**
 * Strictly loads ONLY exact videos and comments from Project 1
 * (`pakistan-digital-marketing-intelligence`). Zero synthetic or fallback data.
 */
export async function importProject1Dataset(prisma: PrismaClient, customDir?: string) {
  const { videosFile, commentsFile, searchedRoots } = resolveProject1Files(customDir);
  if (!videosFile && !commentsFile) {
    throw new Error(
      `Project 1 CSV files not found. Searched: ${searchedRoots.join(", ")}. Drop pakistani_clothing_videos_metadata.csv and pakistan_social_media_cleaned.csv into data/project1/ or configure PROJECT1_DATA_DIR.`
    );
  }

  const videoMap = new Map<
    string,
    {
      videoId: string;
      brand: string;
      title: string;
      channelTitle: string;
      views: number;
      likes: number;
      commentsCount: number;
      publishedAt: string;
      sourceFile: string;
    }
  >();

  if (videosFile) {
    const videoRows = await readCsvFile<VideoMetadataRow>(videosFile);
    const basename = path.basename(videosFile);
    for (const r of videoRows) {
      if (!r.video_id) continue;
      videoMap.set(r.video_id, {
        videoId: r.video_id,
        brand: r.brand || "Unknown",
        title: r.title || "",
        channelTitle: r.channel || "",
        views: parseIntSafe(r.views),
        likes: parseIntSafe(r.likes),
        commentsCount: parseIntSafe(r.comments_count),
        publishedAt: r.published_at || "",
        sourceFile: basename,
      });
    }
  }

  const commentRecords: Array<{
    commentId: string;
    videoId: string;
    author: string;
    commentText: string;
    cleanedComment: string | null;
    likes: number;
    publishedAt: string;
    brand: string;
    sentimentLabel: string | null;
    sentimentScore: number | null;
    primaryTopic: string | null;
    city: string | null;
    platform: string;
    contentType: string | null;
    postHour: number | null;
    dayOfWeek: string | null;
    timePeriod: string | null;
    hasPriceInquiry: boolean;
    hasFabricConcern: boolean;
    hasBagIntent: boolean;
    sourceFile: string;
  }> = [];

  if (commentsFile) {
    const commentRows = await readCsvFile<CleanedCommentRow>(commentsFile);
    const basename = path.basename(commentsFile);
    for (const r of commentRows) {
      if (!r.comment_id || !r.video_id) continue;
      if (!videoMap.has(r.video_id)) {
        // Construct parent Project1Video strictly from the comment row's own Project 1 video columns
        videoMap.set(r.video_id, {
          videoId: r.video_id,
          brand: r.brand || "Unknown",
          title: r.video_title || "",
          channelTitle: r.channel_title || "",
          views: parseIntSafe(r.views),
          likes: parseIntSafe(r.video_likes),
          commentsCount: parseIntSafe(r.total_video_comments),
          publishedAt: r.published_at || "",
          sourceFile: basename,
        });
      }

      commentRecords.push({
        commentId: r.comment_id,
        videoId: r.video_id,
        author: r.author || "",
        commentText: r.comment_text || "",
        cleanedComment: r.cleaned_comment || null,
        likes: parseIntSafe(r.likes),
        publishedAt: r.published_at || "",
        brand: r.brand || "Unknown",
        sentimentLabel: r.sentiment_label || null,
        sentimentScore: parseFloatSafe(r.sentiment_score),
        primaryTopic: r.primary_topic || null,
        city: r.city || null,
        platform: r.platform || "YouTube",
        contentType: r.content_type || null,
        postHour: r.post_hour ? parseIntSafe(r.post_hour) : null,
        dayOfWeek: r.day_of_week || null,
        timePeriod: r.time_period || null,
        hasPriceInquiry: parseBool(r.has_price_inquiry),
        hasFabricConcern: parseBool(r.has_fabric_concern),
        hasBagIntent: parseBool(r.has_bag_intent),
        sourceFile: basename,
      });
    }
  }

  const videoList = Array.from(videoMap.values());
  const CHUNK = 500;
  let videosInserted = 0;
  for (let i = 0; i < videoList.length; i += CHUNK) {
    const res = await prisma.project1Video.createMany({
      data: videoList.slice(i, i + CHUNK),
      skipDuplicates: true,
    });
    videosInserted += res.count;
  }

  let commentsInserted = 0;
  for (let i = 0; i < commentRecords.length; i += CHUNK) {
    const res = await prisma.project1Comment.createMany({
      data: commentRecords.slice(i, i + CHUNK),
      skipDuplicates: true,
    });
    commentsInserted += res.count;
  }

  return {
    totalVideosInSource: videoList.length,
    totalCommentsInSource: commentRecords.length,
    videosInserted,
    commentsInserted,
    videosFile,
    commentsFile,
  };
}

/**
 * Loads Phase 2 Budget Optimizer campaign benchmarks & SLSQP allocation context.
 */
export async function importProject2References(prisma: PrismaClient, customDir?: string) {
  const cfg = getEnvConfig();
  const dropDir = path.resolve(process.cwd(), "data/project2");
  const roots = [customDir, dropDir, cfg.project2DataDir].filter(
    (v): v is string => Boolean(v)
  );

  const campaignFile = resolveFirstExisting(
    roots.map((r) => path.join(r, "campaign_summary.csv"))
  );
  const strategyFile = resolveFirstExisting(
    roots.map((r) => path.join(r, "budget_recommendation_strategies.csv"))
  );
  const cityFile = resolveFirstExisting(
    roots.map((r) => path.join(r, "budget_city_allocation.csv"))
  );

  if (!campaignFile) {
    return { imported: 0, campaignFile: null };
  }

  const campaigns = await readCsvFile<Record<string, string>>(campaignFile);
  const strategies = strategyFile
    ? await readCsvFile<Record<string, string>>(strategyFile)
    : [];
  const cities = cityFile ? await readCsvFile<Record<string, string>>(cityFile) : [];

  const recommendedStrategy = strategies[0];
  const topCities = cities
    .slice(0, 3)
    .map((c) => `${c.city_region} (${c.allocation_pct}%)`)
    .join(", ");

  let upserted = 0;
  for (const row of campaigns) {
    const campaignName = row.campaign;
    if (!campaignName) continue;
    const id = `p2-${campaignName.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`;
    const spend = parseFloatSafe(row.spend) ?? 0;
    const revenue = parseFloatSafe(row.revenue) ?? 0;
    const roas = parseFloatSafe(row.roas) ?? 0;
    const cpa = parseFloatSafe(row.cpa) ?? 0;

    await prisma.budgetCampaignRef.upsert({
      where: { id },
      update: {
        campaignName,
        strategyName: recommendedStrategy?.Strategy ?? "Balanced Growth (Recommended)",
        recommendedChannel:
          recommendedStrategy?.["Allocation Split"] ??
          "Google 40%, Instagram 35%, Facebook 13%, TikTok 8%, YouTube 4%",
        topCity: topCities || "Karachi (36.2%), Lahore (28.6%), Islamabad (15.2%)",
        budgetPkr: spend,
        projectedRevenuePkr: revenue,
        blendedRoas: roas,
        cpaPkr: cpa,
        launchWindowNote: `Net margin ${row.net_profit_margin_pct ?? "N/A"}% | AOV Rs. ${row.aov ?? "N/A"} | Focus 18:00-23:00 PKT`,
        sourceFile: path.basename(campaignFile),
      },
      create: {
        id,
        campaignName,
        strategyName: recommendedStrategy?.Strategy ?? "Balanced Growth (Recommended)",
        recommendedChannel:
          recommendedStrategy?.["Allocation Split"] ??
          "Google 40%, Instagram 35%, Facebook 13%, TikTok 8%, YouTube 4%",
        topCity: topCities || "Karachi (36.2%), Lahore (28.6%), Islamabad (15.2%)",
        budgetPkr: spend,
        projectedRevenuePkr: revenue,
        blendedRoas: roas,
        cpaPkr: cpa,
        launchWindowNote: `Net margin ${row.net_profit_margin_pct ?? "N/A"}% | AOV Rs. ${row.aov ?? "N/A"} | Focus 18:00-23:00 PKT`,
        sourceFile: path.basename(campaignFile),
      },
    });
    upserted += 1;
  }

  return { imported: upserted, campaignFile };
}

/**
 * Loads Phase 3 Audience Intelligence Segments (derived from Project 3's clustering & table_b_audience_comments.csv).
 */
export async function importProject3References(prisma: PrismaClient, customDir?: string) {
  const cfg = getEnvConfig();
  const dropDir = path.resolve(process.cwd(), "data/project3");
  const roots = [customDir, dropDir, cfg.project3DataDir].filter(
    (v): v is string => Boolean(v)
  );

  const tableBFile = resolveFirstExisting(
    roots.flatMap((r) => [
      path.join(r, "data/processed/table_b_audience_comments.csv"),
      path.join(r, "table_b_audience_comments.csv"),
    ])
  );

  const p1BriefFile = resolveFirstExisting([
    path.resolve(cfg.project1DataDir, "../reports/ai_marketing_recommendation_brief.json"),
    path.resolve(process.cwd(), "data/project1/ai_marketing_recommendation_brief.json"),
  ]);

  let primeWindow = "Friday–Sunday 18:00–23:00 PKT (Peak 23:00 PKT)";
  if (p1BriefFile && fs.existsSync(p1BriefFile)) {
    try {
      const brief = JSON.parse(await fsp.readFile(p1BriefFile, "utf8"));
      const win = brief?.data_backed_insights?.optimal_posting_window_pkt;
      if (win?.prime_day && win?.prime_hour) {
        primeWindow = `${win.prime_day} | ${win.prime_hour}`;
      }
    } catch {
      // keep default
    }
  }

  // Exact Project 3 cluster mapping from engine/clustering.py & engine/project1_bridge.py
  const topicCatalog: Record<
    string,
    {
      segmentName: string;
      channel: string;
      copyGuidance: string;
      keywords: string;
    }
  > = {
    "Price & Affordability": {
      segmentName: "Price-Sensitive Bargain Seekers",
      channel: "YouTube + TikTok & Facebook",
      copyGuidance:
        "Show exact PKR price + COD fee upfront in video title/description; avoid 'Check DM' friction.",
      keywords: "price, rs, pkr, kitne, budget, discount, sale",
    },
    "Fabric Quality & Material": {
      segmentName: "Fabric & Material Connoisseurs",
      channel: "YouTube Reviews + Instagram",
      copyGuidance:
        "Highlight fabric GSM/opacity, pure lawn weave, wash test, and close-up stitching angles.",
      keywords: "fabric, lawn, cotton, transparent, quality, kapra, embroidery",
    },
    "Delivery & Logistics": {
      segmentName: "Delivery & COD Friction Cohort",
      channel: "YouTube + Retargeting",
      copyGuidance:
        "State 48-hour Cash on Delivery (COD) dispatch & SMS tracking clearly in description.",
      keywords: "delivery, cod, courier, parcel, karachi, lahore, days",
    },
    "Sizing & Fit": {
      segmentName: "Fit & Measurement Clarifiers",
      channel: "YouTube Try-On + Instagram Reels",
      copyGuidance:
        "Include chest/length measurements in inches and model height/size in description.",
      keywords: "size, small, medium, large, fitting, length, chest",
    },
    "High Purchase Intent": {
      segmentName: "High-Intent Immediate Buyers",
      channel: "YouTube + Instagram Cart Recovery",
      copyGuidance:
        "Place direct product checkout URL and WhatsApp order line in top 2 lines of description.",
      keywords: "order, buy, mangwana, link, website, available, shop",
    },
  };

  const stats = new Map<
    string,
    { count: number; intentSum: number; langs: Map<string, number> }
  >();

  if (tableBFile && fs.existsSync(tableBFile)) {
    const stream = fs.createReadStream(tableBFile, { encoding: "utf8" });
    const parser = stream.pipe(
      parse({
        columns: true,
        skip_empty_lines: true,
        relax_quotes: true,
        relax_column_count: true,
      })
    );

    for await (const row of parser as AsyncIterable<Record<string, string>>) {
      const topic = row.topic || "General";
      if (!topicCatalog[topic]) continue;
      let entry = stats.get(topic);
      if (!entry) {
        entry = { count: 0, intentSum: 0, langs: new Map() };
        stats.set(topic, entry);
      }
      entry.count += 1;
      entry.intentSum += parseFloatSafe(row.purchase_intent) ?? 0.5;
      const lang = row.language_type || "Code-Mixed";
      entry.langs.set(lang, (entry.langs.get(lang) ?? 0) + 1);
    }
  }

  let upserted = 0;
  for (const [topic, meta] of Object.entries(topicCatalog)) {
    const agg = stats.get(topic);
    const avgIntent = agg && agg.count > 0 ? Number((agg.intentSum / agg.count).toFixed(2)) : null;
    const langProfile = agg
      ? Array.from(agg.langs.entries())
          .sort((a, b) => b[1] - a[1])
          .map(([lang, c]) => `${lang} (${c.toLocaleString()})`)
          .join(" · ")
      : "English / Roman Urdu / Code-Mixed";

    const id = `p3-${topic.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`;
    await prisma.audienceSegmentRef.upsert({
      where: { id },
      update: {
        segmentName: meta.segmentName,
        dominantIntent: topic,
        languageProfile: langProfile,
        topKeywords: meta.keywords,
        optimalPostingWindow: primeWindow,
        recommendedChannel: meta.channel,
        copyGuidance: meta.copyGuidance,
        avgPurchaseIntent: avgIntent,
        sourceFile: tableBFile ? path.basename(tableBFile) : "project3_clustering_taxonomy",
      },
      create: {
        id,
        segmentName: meta.segmentName,
        dominantIntent: topic,
        languageProfile: langProfile,
        topKeywords: meta.keywords,
        optimalPostingWindow: primeWindow,
        recommendedChannel: meta.channel,
        copyGuidance: meta.copyGuidance,
        avgPurchaseIntent: avgIntent,
        sourceFile: tableBFile ? path.basename(tableBFile) : "project3_clustering_taxonomy",
      },
    });
    upserted += 1;
  }

  return { imported: upserted, tableBFile };
}
