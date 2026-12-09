"use client";

import React, { useCallback, useEffect, useState } from "react";
import { FolderPlus, Link2, Sparkles, Trash2 } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { SUPPORTED_TIMEZONES } from "@/lib/env";

interface BudgetCampaignRef {
  id: string;
  campaignName: string;
  strategyName: string;
  blendedRoas: number;
  cpaPkr: number;
  recommendedChannel: string;
  topCity: string;
  launchWindowNote: string;
}

interface AudienceSegmentRef {
  id: string;
  segmentName: string;
  dominantIntent: string;
  languageProfile: string;
  optimalPostingWindow: string;
  copyGuidance: string;
}

interface Project1VideoSummary {
  videoId: string;
  brand: string;
  title: string;
  channelTitle: string;
  views: number;
  commentsCount: number;
  _count?: { comments: number };
}

interface ProjectRecord {
  id: string;
  name: string;
  brandName?: string | null;
  description?: string | null;
  defaultTz: string;
  budgetCampaignId?: string | null;
  audienceSegmentId?: string | null;
  budgetCampaign?: BudgetCampaignRef | null;
  audienceSegment?: AudienceSegmentRef | null;
  project1Links: Array<{
    id: string;
    project1Video: Project1VideoSummary;
  }>;
  _count: { products: number; videoAssets: number; scheduledJobs: number };
}

export default function ProjectsPage() {
  const [activeProjectId, setActiveProjectId] = useState("");
  const [projects, setProjects] = useState<ProjectRecord[]>([]);
  const [campaigns, setCampaigns] = useState<BudgetCampaignRef[]>([]);
  const [segments, setSegments] = useState<AudienceSegmentRef[]>([]);
  const [p1Videos, setP1Videos] = useState<Project1VideoSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [banner, setBanner] = useState("");

  // Create form
  const [name, setName] = useState("");
  const [brandName, setBrandName] = useState("");
  const [description, setDescription] = useState("");
  const [defaultTz, setDefaultTz] = useState("Asia/Karachi");
  const [budgetCampaignId, setBudgetCampaignId] = useState("");
  const [audienceSegmentId, setAudienceSegmentId] = useState("");
  const [linkVideoMap, setLinkVideoMap] = useState<Record<string, string>>({});

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [projRes, phasesRes] = await Promise.all([
        fetch("/api/projects", { cache: "no-store" }),
        fetch("/api/phases?take=50", { cache: "no-store" }),
      ]);
      if (projRes.ok) {
        const d = await projRes.json();
        setProjects(d.projects ?? []);
      }
      if (phasesRes.ok) {
        const d = await phasesRes.json();
        setCampaigns(d.phase2?.budgetCampaigns ?? []);
        setSegments(d.phase3?.audienceSegments ?? []);
        setP1Videos(d.phase1?.videos ?? []);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const createProject = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/projects", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name,
        brandName: brandName || null,
        description: description || null,
        defaultTz,
        budgetCampaignId: budgetCampaignId || null,
        audienceSegmentId: audienceSegmentId || null,
      }),
    });
    const data = await res.json();
    if (res.ok) {
      setBanner(`Project "${data.project.name}" created.`);
      setName("");
      setBrandName("");
      setDescription("");
      window.localStorage.setItem("p4_active_project_id", data.project.id);
      setActiveProjectId(data.project.id);
      await loadAll();
    } else {
      setBanner(data.error || "Failed to create project.");
    }
  };

  const linkProject1Video = async (projectId: string) => {
    const videoId = linkVideoMap[projectId];
    if (!videoId) return;
    const res = await fetch(`/api/projects/${projectId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ linkProject1VideoId: videoId }),
    });
    if (res.ok) {
      setBanner("Linked Project 1 reference video.");
      await loadAll();
    }
  };

  const unlinkProject1Video = async (projectId: string, videoId: string) => {
    const res = await fetch(`/api/projects/${projectId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ unlinkProject1VideoId: videoId }),
    });
    if (res.ok) {
      await loadAll();
    }
  };

  const deleteProject = async (projectId: string) => {
    const res = await fetch(`/api/projects/${projectId}`, { method: "DELETE" });
    if (res.ok) {
      setBanner("Project deleted.");
      await loadAll();
    }
  };

  return (
    <AppShell activeProjectId={activeProjectId} onProjectChange={setActiveProjectId}>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Projects &amp; Cross-Phase Context
          </h1>
          <p className="text-sm text-slate-500">
            Organize brand launches and link Phase 1 (Project 1 videos), Phase 2 (Budget
            Optimizer), and Phase 3 (Audience Segments).
          </p>
        </div>

        {banner && (
          <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm text-emerald-800">
            {banner}
          </div>
        )}

        <div className="grid gap-6 lg:grid-cols-3">
          {/* Create Project Form */}
          <form
            onSubmit={createProject}
            className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-4 h-fit"
          >
            <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
              <FolderPlus className="h-4 w-4 text-emerald-600" /> Create New Project
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">
                Project Name *
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Eid Festive Lawn Launch"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">
                Brand Name
              </label>
              <input
                type="text"
                value={brandName}
                onChange={(e) => setBrandName(e.target.value)}
                placeholder="e.g., Karachi Pret Studio"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">
                Default Timezone
              </label>
              <select
                value={defaultTz}
                onChange={(e) => setDefaultTz(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                {SUPPORTED_TIMEZONES.map((tz) => (
                  <option key={tz.value} value={tz.value}>
                    {tz.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">
                Phase 2 Budget Campaign Link (Optional)
              </label>
              <select
                value={budgetCampaignId}
                onChange={(e) => setBudgetCampaignId(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                <option value="">None</option>
                {campaigns.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.campaignName} (ROAS {c.blendedRoas}x)
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">
                Phase 3 Audience Segment Link (Optional)
              </label>
              <select
                value={audienceSegmentId}
                onChange={(e) => setAudienceSegmentId(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                <option value="">None</option>
                {segments.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.segmentName}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">
                Description
              </label>
              <textarea
                rows={2}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Campaign notes and target goals..."
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>

            <button
              type="submit"
              className="w-full rounded-lg bg-emerald-600 py-2 text-sm font-semibold text-white hover:bg-emerald-700"
            >
              Create Project
            </button>
          </form>

          {/* Project List */}
          <div className="lg:col-span-2 space-y-4">
            {loading ? (
              <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
                Loading projects...
              </div>
            ) : projects.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">
                No projects yet. Create one on the left to get started.
              </div>
            ) : (
              projects.map((p) => {
                const isSelected = activeProjectId === p.id;
                return (
                  <div
                    key={p.id}
                    className={`rounded-2xl border bg-white p-5 shadow-sm space-y-4 ${
                      isSelected ? "border-emerald-500 ring-2 ring-emerald-100" : "border-slate-200"
                    }`}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <div className="flex items-center gap-2">
                          <h2 className="text-lg font-bold text-slate-900">{p.name}</h2>
                          {p.brandName && (
                            <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-700">
                              {p.brandName}
                            </span>
                          )}
                          {isSelected && (
                            <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-semibold text-emerald-800">
                              Active
                            </span>
                          )}
                        </div>
                        {p.description && (
                          <p className="mt-1 text-xs text-slate-500">{p.description}</p>
                        )}
                      </div>

                      <div className="flex items-center gap-2">
                        {!isSelected && (
                          <button
                            onClick={() => {
                              window.localStorage.setItem("p4_active_project_id", p.id);
                              setActiveProjectId(p.id);
                            }}
                            className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-700 hover:bg-emerald-100"
                          >
                            Switch To
                          </button>
                        )}
                        <button
                          onClick={() => deleteProject(p.id)}
                          className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                          title="Delete project"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-3 gap-3 rounded-xl bg-slate-50 p-3 text-center">
                      <div>
                        <div className="text-lg font-bold text-slate-900">{p._count.products}</div>
                        <div className="text-[11px] text-slate-500">Products</div>
                      </div>
                      <div>
                        <div className="text-lg font-bold text-slate-900">
                          {p._count.videoAssets}
                        </div>
                        <div className="text-[11px] text-slate-500">R2 Videos</div>
                      </div>
                      <div>
                        <div className="text-lg font-bold text-slate-900">
                          {p._count.scheduledJobs}
                        </div>
                        <div className="text-[11px] text-slate-500">Schedules</div>
                      </div>
                    </div>

                    {/* Cross-Phase Links */}
                    <div className="grid gap-3 sm:grid-cols-2 text-xs">
                      <div className="rounded-xl border border-slate-200 p-3">
                        <div className="font-semibold text-slate-700 flex items-center gap-1">
                          <Sparkles className="h-3.5 w-3.5 text-indigo-600" /> Phase 2 Budget Link
                        </div>
                        {p.budgetCampaign ? (
                          <div className="mt-1 space-y-0.5 text-slate-600">
                            <div className="font-medium text-slate-900">
                              {p.budgetCampaign.campaignName}
                            </div>
                            <div>
                              ROAS {p.budgetCampaign.blendedRoas}x · CPA Rs.{" "}
                              {p.budgetCampaign.cpaPkr}
                            </div>
                            <div className="text-[11px] text-slate-500">
                              {p.budgetCampaign.recommendedChannel}
                            </div>
                          </div>
                        ) : (
                          <p className="mt-1 text-slate-400">No Phase 2 campaign linked.</p>
                        )}
                      </div>

                      <div className="rounded-xl border border-slate-200 p-3">
                        <div className="font-semibold text-slate-700 flex items-center gap-1">
                          <Sparkles className="h-3.5 w-3.5 text-emerald-600" /> Phase 3 Audience
                          Segment
                        </div>
                        {p.audienceSegment ? (
                          <div className="mt-1 space-y-0.5 text-slate-600">
                            <div className="font-medium text-slate-900">
                              {p.audienceSegment.segmentName}
                            </div>
                            <div>{p.audienceSegment.optimalPostingWindow}</div>
                            <div className="text-[11px] text-slate-500">
                              {p.audienceSegment.copyGuidance}
                            </div>
                          </div>
                        ) : (
                          <p className="mt-1 text-slate-400">No Phase 3 segment linked.</p>
                        )}
                      </div>
                    </div>

                    {/* Project 1 Reference Links */}
                    <div className="rounded-xl border border-slate-200 p-3 space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-slate-700 flex items-center gap-1">
                          <Link2 className="h-3.5 w-3.5 text-emerald-600" /> Linked Project 1
                          Reference Videos (Exact Project 1 Records)
                        </span>
                      </div>

                      {p.project1Links.length === 0 ? (
                        <p className="text-xs text-slate-400">No linked Project 1 records.</p>
                      ) : (
                        <div className="space-y-1.5">
                          {p.project1Links.map((lnk) => (
                            <div
                              key={lnk.id}
                              className="flex items-center justify-between gap-2 rounded-lg bg-slate-50 px-2.5 py-1.5 text-xs"
                            >
                              <div className="min-w-0">
                                <span className="font-semibold text-slate-800">
                                  [{lnk.project1Video.brand}]
                                </span>{" "}
                                <span className="text-slate-700 truncate">
                                  {lnk.project1Video.title}
                                </span>{" "}
                                <span className="text-slate-400">
                                  ({lnk.project1Video.views.toLocaleString()} views ·{" "}
                                  {lnk.project1Video._count?.comments ?? 0} scraped comments)
                                </span>
                              </div>
                              <button
                                onClick={() =>
                                  unlinkProject1Video(p.id, lnk.project1Video.videoId)
                                }
                                className="text-rose-600 hover:underline flex-shrink-0"
                              >
                                Unlink
                              </button>
                            </div>
                          ))}
                        </div>
                      )}

                      {p1Videos.length > 0 && (
                        <div className="flex gap-2 pt-1">
                          <select
                            value={linkVideoMap[p.id] ?? ""}
                            onChange={(e) =>
                              setLinkVideoMap((prev) => ({ ...prev, [p.id]: e.target.value }))
                            }
                            className="flex-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs"
                          >
                            <option value="">Select exact Project 1 video to link...</option>
                            {p1Videos.map((v) => (
                              <option key={v.videoId} value={v.videoId}>
                                [{v.brand}] {v.title.slice(0, 60)} ({v.views.toLocaleString()}{" "}
                                views)
                              </option>
                            ))}
                          </select>
                          <button
                            type="button"
                            onClick={() => linkProject1Video(p.id)}
                            className="rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
                          >
                            Link
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>
    </AppShell>
  );
}
