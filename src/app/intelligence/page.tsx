"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  Database,
  DollarSign,
  ExternalLink,
  MessageSquare,
  RefreshCw,
  Search,
  Users,
  Video,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";

interface P1Video {
  videoId: string;
  brand: string;
  title: string;
  channelTitle: string;
  views: number;
  likes: number;
  commentsCount: number;
  publishedAt: string;
  sourceFile: string;
  _count: { comments: number };
}

interface P1Comment {
  commentId: string;
  author: string;
  commentText: string;
  likes: number;
  publishedAt: string;
  sentimentLabel?: string | null;
  sentimentScore?: number | null;
  primaryTopic?: string | null;
  city?: string | null;
  hasPriceInquiry: boolean;
  hasFabricConcern: boolean;
  hasBagIntent: boolean;
}

interface P2Campaign {
  id: string;
  campaignName: string;
  strategyName: string;
  recommendedChannel: string;
  topCity: string;
  budgetPkr: number;
  projectedRevenuePkr: number;
  blendedRoas: number;
  cpaPkr: number;
  launchWindowNote: string;
  sourceFile: string;
}

interface P3Segment {
  id: string;
  segmentName: string;
  dominantIntent: string;
  languageProfile: string;
  topKeywords: string;
  optimalPostingWindow: string;
  recommendedChannel: string;
  copyGuidance: string;
  avgPurchaseIntent?: number | null;
  sourceFile: string;
}

export default function IntelligencePage() {
  const [tab, setTab] = useState<"phase1" | "phase2" | "phase3">("phase1");
  const [brand, setBrand] = useState("");
  const [q, setQ] = useState("");
  const [selectedVideoId, setSelectedVideoId] = useState("");
  const [importing, setImporting] = useState(false);
  const [banner, setBanner] = useState("");

  const [p1Stats, setP1Stats] = useState({ totalVideos: 0, totalComments: 0 });
  const [brands, setBrands] = useState<Array<{ brand: string; count: number }>>([]);
  const [videos, setVideos] = useState<P1Video[]>([]);
  const [comments, setComments] = useState<P1Comment[]>([]);
  const [campaigns, setCampaigns] = useState<P2Campaign[]>([]);
  const [segments, setSegments] = useState<P3Segment[]>([]);
  const [loading, setLoading] = useState(true);

  const loadPhases = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (brand) params.set("brand", brand);
      if (q.trim()) params.set("q", q.trim());
      if (selectedVideoId) params.set("videoId", selectedVideoId);
      params.set("take", "40");

      const res = await fetch(`/api/phases?${params.toString()}`, { cache: "no-store" });
      if (res.ok) {
        const d = await res.json();
        setP1Stats({
          totalVideos: d.phase1?.totalVideos ?? 0,
          totalComments: d.phase1?.totalComments ?? 0,
        });
        setBrands(d.phase1?.brands ?? []);
        setVideos(d.phase1?.videos ?? []);
        setComments(d.phase1?.selectedComments ?? []);
        setCampaigns(d.phase2?.budgetCampaigns ?? []);
        setSegments(d.phase3?.audienceSegments ?? []);
      }
    } finally {
      setLoading(false);
    }
  }, [brand, q, selectedVideoId]);

  useEffect(() => {
    loadPhases();
  }, [loadPhases]);

  const runImport = async () => {
    setImporting(true);
    setBanner("");
    try {
      const res = await fetch("/api/phases", { method: "POST" });
      const data = await res.json();
      if (!res.ok) {
        setBanner(data.error || "Import failed.");
        return;
      }
      setBanner(
        `Imported Phase 1 (${data.imported.phase1.totalVideosInSource} videos, ${data.imported.phase1.totalCommentsInSource} comments), Phase 2 (${data.imported.phase2.imported} campaigns), Phase 3 (${data.imported.phase3.imported} segments).`
      );
      await loadPhases();
    } finally {
      setImporting(false);
    }
  };

  return (
    <AppShell>
      <div className="space-y-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
              Cross-Phase Marketing Intelligence (Phases 1–3)
            </h1>
            <p className="text-sm text-slate-500">
              Strictly grounded in Project 1 (<code>pakistan-digital-marketing-intelligence</code>),
              Project 2 Budget Optimizer, and Project 3 Audience Segments. Zero fabricated records.
            </p>
          </div>
          <button
            onClick={runImport}
            disabled={importing}
            className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-60"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${importing ? "animate-spin" : ""}`} />
            {importing ? "Importing Datasets..." : "Sync / Import Phases 1–3"}
          </button>
        </div>

        {banner && (
          <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm text-emerald-800">
            {banner}
          </div>
        )}

        {/* Phase Tabs */}
        <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3">
          <button
            onClick={() => setTab("phase1")}
            className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold ${
              tab === "phase1"
                ? "bg-emerald-600 text-white"
                : "bg-white border border-slate-200 text-slate-700"
            }`}
          >
            <Video className="h-4 w-4" />
            Phase 1: Exact Videos ({p1Stats.totalVideos}) &amp; Comments ({p1Stats.totalComments})
          </button>
          <button
            onClick={() => setTab("phase2")}
            className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold ${
              tab === "phase2"
                ? "bg-emerald-600 text-white"
                : "bg-white border border-slate-200 text-slate-700"
            }`}
          >
            <DollarSign className="h-4 w-4" />
            Phase 2: Budget Optimizer ({campaigns.length})
          </button>
          <button
            onClick={() => setTab("phase3")}
            className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold ${
              tab === "phase3"
                ? "bg-emerald-600 text-white"
                : "bg-white border border-slate-200 text-slate-700"
            }`}
          >
            <Users className="h-4 w-4" />
            Phase 3: Audience Segments ({segments.length})
          </button>
        </div>

        {/* PHASE 1 TAB */}
        {tab === "phase1" && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-3 rounded-xl border border-slate-200 bg-white p-3">
              <select
                value={brand}
                onChange={(e) => {
                  setBrand(e.target.value);
                  setSelectedVideoId("");
                }}
                className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium"
              >
                <option value="">All Project 1 Brands ({brands.length})</option>
                {brands.map((b) => (
                  <option key={b.brand} value={b.brand}>
                    {b.brand} ({b.count})
                  </option>
                ))}
              </select>

              <div className="relative flex-1 min-w-[200px]">
                <Search className="absolute left-2.5 top-2 h-3.5 w-3.5 text-slate-400" />
                <input
                  type="text"
                  value={q}
                  onChange={(e) => setQ(e.target.value)}
                  placeholder="Search exact Project 1 video title, channel, or video ID..."
                  className="w-full rounded-lg border border-slate-200 py-1.5 pl-8 pr-3 text-xs"
                />
              </div>
            </div>

            {loading ? (
              <div className="rounded-xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
                Loading Project 1 records...
              </div>
            ) : p1Stats.totalVideos === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-300 bg-white p-12 text-center space-y-2">
                <Database className="mx-auto h-8 w-8 text-slate-400" />
                <p className="text-sm font-semibold text-slate-700">
                  No linked Project 1 records
                </p>
                <p className="text-xs text-slate-500">
                  Click &ldquo;Sync / Import Phases 1–3&rdquo; above or run{" "}
                  <code>npm run seed:phases</code> to import exact Project 1 CSVs.
                </p>
              </div>
            ) : (
              <div className="grid gap-6 lg:grid-cols-2">
                {/* Video List */}
                <div className="rounded-2xl border border-slate-200 bg-white divide-y divide-slate-200 max-h-[650px] overflow-y-auto">
                  {videos.length === 0 ? (
                    <div className="p-8 text-center text-xs text-slate-400">
                      No linked Project 1 records match this search filter.
                    </div>
                  ) : (
                    videos.map((v) => {
                      const active = selectedVideoId === v.videoId;
                      return (
                        <button
                          key={v.videoId}
                          onClick={() => setSelectedVideoId(v.videoId)}
                          className={`w-full p-4 text-left transition-colors ${
                            active ? "bg-emerald-50" : "hover:bg-slate-50"
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-700">
                              {v.brand}
                            </span>
                            <span className="font-mono text-[11px] text-slate-400">
                              {v.videoId}
                            </span>
                          </div>
                          <div className="mt-1.5 text-sm font-semibold text-slate-900">
                            {v.title}
                          </div>
                          <div className="mt-1 flex flex-wrap items-center gap-3 text-xs text-slate-500">
                            <span>Channel: {v.channelTitle}</span>
                            <span>{v.views.toLocaleString()} views</span>
                            <span>{v.likes.toLocaleString()} likes</span>
                            <span className="font-semibold text-emerald-700">
                              {v._count.comments} cleaned comments
                            </span>
                          </div>
                        </button>
                      );
                    })
                  )}
                </div>

                {/* Selected Video Exact Comments */}
                <div className="rounded-2xl border border-slate-200 bg-white p-5 max-h-[650px] overflow-y-auto space-y-3">
                  <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                    <h2 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                      <MessageSquare className="h-4 w-4 text-emerald-600" /> Exact Project 1
                      Comments
                    </h2>
                    {selectedVideoId && (
                      <a
                        href={`https://www.youtube.com/watch?v=${selectedVideoId}`}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:underline"
                      >
                        <ExternalLink className="h-3 w-3" /> Watch on YouTube
                      </a>
                    )}
                  </div>

                  {!selectedVideoId ? (
                    <p className="py-10 text-center text-xs text-slate-400">
                      Select a Project 1 video on the left to inspect its exact scraped comments.
                    </p>
                  ) : comments.length === 0 ? (
                    <p className="py-10 text-center text-xs text-slate-400">
                      No linked Project 1 records (0 cleaned comments stored for this video ID).
                    </p>
                  ) : (
                    comments.map((c) => (
                      <div
                        key={c.commentId}
                        className="rounded-xl border border-slate-200 bg-slate-50 p-3 space-y-1.5 text-xs"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-semibold text-slate-800">{c.author}</span>
                          <div className="flex flex-wrap gap-1">
                            {c.sentimentLabel && (
                              <span className="rounded bg-white px-1.5 py-0.5 text-[10px] font-semibold border border-slate-200">
                                {c.sentimentLabel}
                              </span>
                            )}
                            {c.primaryTopic && (
                              <span className="rounded bg-indigo-50 px-1.5 py-0.5 text-[10px] font-medium text-indigo-700">
                                {c.primaryTopic}
                              </span>
                            )}
                            {c.hasPriceInquiry && (
                              <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold text-amber-800">
                                Price Inquiry
                              </span>
                            )}
                            {c.hasFabricConcern && (
                              <span className="rounded bg-rose-100 px-1.5 py-0.5 text-[10px] font-semibold text-rose-800">
                                Fabric Concern
                              </span>
                            )}
                          </div>
                        </div>
                        <p className="text-slate-700">{c.commentText}</p>
                        <div className="text-[11px] text-slate-400">
                          Likes: {c.likes} · {c.publishedAt}
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}
          </div>
        )}

        {/* PHASE 2 TAB */}
        {tab === "phase2" && (
          <div className="grid gap-4 md:grid-cols-2">
            {campaigns.length === 0 ? (
              <div className="md:col-span-2 rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center text-xs text-slate-500">
                No Phase 2 campaign benchmarks imported yet. Click &ldquo;Sync / Import Phases
                1–3&rdquo;.
              </div>
            ) : (
              campaigns.map((c) => (
                <div
                  key={c.id}
                  className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-2"
                >
                  <div className="flex items-center justify-between">
                    <h3 className="text-base font-bold text-slate-900">{c.campaignName}</h3>
                    <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-bold text-emerald-700">
                      {c.blendedRoas}x ROAS
                    </span>
                  </div>
                  <div className="text-xs text-slate-500">
                    Strategy: <strong>{c.strategyName}</strong> · CPA: Rs. {c.cpaPkr}
                  </div>
                  <div className="rounded-lg bg-slate-50 p-3 text-xs text-slate-700 space-y-1">
                    <div>
                      <strong>Channel Split:</strong> {c.recommendedChannel}
                    </div>
                    <div>
                      <strong>Top Cities:</strong> {c.topCity}
                    </div>
                    <div>
                      <strong>Launch Timing:</strong> {c.launchWindowNote}
                    </div>
                  </div>
                  <div className="text-[11px] text-slate-400">Source: {c.sourceFile}</div>
                </div>
              ))
            )}
          </div>
        )}

        {/* PHASE 3 TAB */}
        {tab === "phase3" && (
          <div className="grid gap-4 md:grid-cols-2">
            {segments.length === 0 ? (
              <div className="md:col-span-2 rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center text-xs text-slate-500">
                No Phase 3 audience segments imported yet. Click &ldquo;Sync / Import Phases
                1–3&rdquo;.
              </div>
            ) : (
              segments.map((s) => (
                <div
                  key={s.id}
                  className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-base font-bold text-slate-900">{s.segmentName}</h3>
                    {s.avgPurchaseIntent != null && (
                      <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-semibold text-indigo-700">
                        Intent: {s.avgPurchaseIntent}
                      </span>
                    )}
                  </div>
                  <div className="text-xs text-slate-600">
                    <strong>Dominant Topic:</strong> {s.dominantIntent}
                  </div>
                  <div className="text-xs text-slate-600">
                    <strong>Language Mix:</strong> {s.languageProfile}
                  </div>
                  <div className="text-xs text-slate-600">
                    <strong>Optimal Posting Window:</strong> {s.optimalPostingWindow}
                  </div>
                  <div className="rounded-lg bg-emerald-50 p-3 text-xs text-emerald-900">
                    <strong>Copy &amp; Video Guidance:</strong> {s.copyGuidance}
                  </div>
                  <div className="text-[11px] text-slate-400">
                    Keywords: {s.topKeywords} · Source: {s.sourceFile}
                  </div>
                </div>
              ))
            )}
          </div>
        )}
      </div>
    </AppShell>
  );
}
