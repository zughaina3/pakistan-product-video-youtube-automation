"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  Calendar,
  CheckCircle2,
  Clock,
  Copy,
  Edit3,
  ExternalLink,
  List,
  Play,
  RefreshCw,
  Search,
  Trash2,
  X,
  XCircle,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { StatusBadge } from "@/components/StatusBadge";
import { SUPPORTED_TIMEZONES } from "@/lib/env";

interface PublishLogItem {
  id: string;
  attempt: number;
  outcome: string;
  message: string;
  createdAt: string;
}

interface ScheduleJobItem {
  id: string;
  title: string;
  description: string;
  tags: string[];
  visibility: string;
  scheduledForUtc: string;
  timezone: string;
  status: string;
  attempts: number;
  maxAttempts: number;
  youtubeVideoId?: string | null;
  youtubeWatchUrl?: string | null;
  publishedAt?: string | null;
  lastError?: string | null;
  project: { id: string; name: string; brandName?: string | null };
  product?: { id: string; name: string; sku?: string | null; targetPricePkr?: number | null } | null;
  videoAsset: {
    id: string;
    title: string;
    originalFilename: string;
    storageKey: string;
    mimeType: string;
    sizeBytes: number;
  };
  youtubeChannel: {
    id: string;
    channelTitle: string;
    channelHandle?: string | null;
    status: string;
  };
  publishLogs: PublishLogItem[];
}

interface DashboardCounts {
  scheduled: number;
  pending: number;
  processing: number;
  published: number;
  failed: number;
  cancelled: number;
}

export default function DashboardPage() {
  const [projectId, setProjectId] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [searchQuery, setSearchQuery] = useState("");
  const [viewMode, setViewMode] = useState<"list" | "calendar">("list");
  const [counts, setCounts] = useState<DashboardCounts>({
    scheduled: 0,
    pending: 0,
    processing: 0,
    published: 0,
    failed: 0,
    cancelled: 0,
  });
  const [jobs, setJobs] = useState<ScheduleJobItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [previewJob, setPreviewJob] = useState<ScheduleJobItem | null>(null);
  const [editJob, setEditJob] = useState<ScheduleJobItem | null>(null);
  const [expandedLogsId, setExpandedLogsId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [actionBanner, setActionBanner] = useState<string>("");

  // Edit modal state
  const [editTitle, setEditTitle] = useState("");
  const [editDesc, setEditDesc] = useState("");
  const [editVisibility, setEditVisibility] = useState("PUBLIC");
  const [editDateTime, setEditDateTime] = useState("");
  const [editTimezone, setEditTimezone] = useState("Asia/Karachi");
  const [savingEdit, setSavingEdit] = useState(false);

  const loadSchedules = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (projectId) params.set("projectId", projectId);
      if (statusFilter !== "ALL") params.set("status", statusFilter);
      if (searchQuery.trim()) params.set("q", searchQuery.trim());

      const res = await fetch(`/api/schedules?${params.toString()}`, { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        setCounts(data.counts);
        setJobs(data.jobs);
      }
    } finally {
      setLoading(false);
    }
  }, [projectId, statusFilter, searchQuery]);

  useEffect(() => {
    loadSchedules();
  }, [loadSchedules]);

  const formatLocal = (iso: string, tz: string) => {
    try {
      return new Intl.DateTimeFormat("en-PK", {
        timeZone: tz,
        dateStyle: "medium",
        timeStyle: "short",
      }).format(new Date(iso));
    } catch {
      return iso;
    }
  };

  const openEditModal = (job: ScheduleJobItem) => {
    setEditJob(job);
    setEditTitle(job.title);
    setEditDesc(job.description);
    setEditVisibility(job.visibility);
    setEditTimezone(job.timezone || "Asia/Karachi");
    // Format YYYY-MM-DDTHH:mm in target timezone
    const dt = new Date(job.scheduledForUtc);
    const parts = new Intl.DateTimeFormat("sv-SE", {
      timeZone: job.timezone || "Asia/Karachi",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
    })
      .format(dt)
      .replace(" ", "T");
    setEditDateTime(parts);
  };

  const saveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editJob) return;
    setSavingEdit(true);
    try {
      const res = await fetch(`/api/schedules/${editJob.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: editTitle,
          description: editDesc,
          visibility: editVisibility,
          localDateTime: editDateTime,
          timezone: editTimezone,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setActionBanner(data.error || "Failed to update schedule.");
      } else {
        setActionBanner("Schedule updated successfully.");
        setEditJob(null);
        await loadSchedules();
      }
    } finally {
      setSavingEdit(false);
    }
  };

  const cancelJob = async (id: string) => {
    const res = await fetch(`/api/schedules/${id}/cancel`, { method: "POST" });
    const data = await res.json();
    setActionBanner(res.ok ? "Scheduled post cancelled." : data.error || "Cancel failed.");
    await loadSchedules();
  };

  const retryJob = async (id: string, immediate: boolean) => {
    const res = await fetch(`/api/schedules/${id}/retry`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ immediate }),
    });
    const data = await res.json();
    if (res.ok) {
      setActionBanner(
        immediate
          ? `Retry executed — status: ${data.job?.status ?? data.result?.status}`
          : "Job re-queued for immediate worker pickup."
      );
    } else {
      setActionBanner(data.error || "Retry failed.");
    }
    await loadSchedules();
  };

  const deleteJob = async (id: string) => {
    const res = await fetch(`/api/schedules/${id}`, { method: "DELETE" });
    const data = await res.json();
    setActionBanner(res.ok ? "Schedule record deleted." : data.error || "Delete failed.");
    await loadSchedules();
  };

  const copyWatchLink = async (id: string, url: string) => {
    await navigator.clipboard.writeText(url);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const calendarGroups = useMemo(() => {
    const map = new Map<string, ScheduleJobItem[]>();
    for (const job of jobs) {
      const dayKey = new Intl.DateTimeFormat("en-CA", {
        timeZone: job.timezone || "Asia/Karachi",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
      }).format(new Date(job.scheduledForUtc));
      const existing = map.get(dayKey) ?? [];
      existing.push(job);
      map.set(dayKey, existing);
    }
    return Array.from(map.entries()).sort((a, b) => a[0].localeCompare(b[0]));
  }, [jobs]);

  const kpis = [
    {
      label: "Scheduled",
      value: counts.scheduled,
      icon: Clock,
      color: "text-indigo-600 bg-indigo-50",
      filter: "SCHEDULED",
    },
    {
      label: "Pending / Processing",
      value: counts.pending + counts.processing,
      icon: RefreshCw,
      color: "text-amber-600 bg-amber-50",
      filter: "PENDING_GROUP",
    },
    {
      label: "Published (Success)",
      value: counts.published,
      icon: CheckCircle2,
      color: "text-emerald-600 bg-emerald-50",
      filter: "PUBLISHED",
    },
    {
      label: "Failed Uploads",
      value: counts.failed,
      icon: AlertTriangle,
      color: "text-rose-600 bg-rose-50",
      filter: "FAILED",
    },
  ];

  return (
    <AppShell activeProjectId={projectId} onProjectChange={setProjectId}>
      <div className="space-y-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
              Automation &amp; Publishing Dashboard
            </h1>
            <p className="text-sm text-slate-500">
              Monitor scheduled product videos, worker execution, retries, and live YouTube links.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={loadSchedules}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <RefreshCw className="h-3.5 w-3.5" /> Refresh
            </button>
            <Link
              href="/videos"
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              Upload Video to R2
            </Link>
          </div>
        </div>

        {actionBanner && (
          <div className="flex items-center justify-between rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm text-emerald-800">
            <span>{actionBanner}</span>
            <button onClick={() => setActionBanner("")} className="text-emerald-700">
              <X className="h-4 w-4" />
            </button>
          </div>
        )}

        {/* KPI Summary Cards */}
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {kpis.map((k) => {
            const Icon = k.icon;
            const active = statusFilter === k.filter;
            return (
              <button
                key={k.label}
                onClick={() => setStatusFilter(active ? "ALL" : k.filter)}
                className={`flex items-center justify-between rounded-xl border bg-white p-4 text-left transition-all ${
                  active
                    ? "border-emerald-500 ring-2 ring-emerald-100"
                    : "border-slate-200 hover:border-slate-300"
                }`}
              >
                <div>
                  <div className="text-xs font-medium text-slate-500">{k.label}</div>
                  <div className="mt-1 text-2xl font-bold text-slate-900">{k.value}</div>
                </div>
                <div className={`rounded-xl p-2.5 ${k.color}`}>
                  <Icon className="h-5 w-5" />
                </div>
              </button>
            );
          })}
        </div>

        {/* Filter & Search Toolbar */}
        <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap gap-1.5">
            {[
              { key: "ALL", label: "All" },
              { key: "SCHEDULED", label: "Scheduled" },
              { key: "PENDING_GROUP", label: "Pending / Processing" },
              { key: "PUBLISHED", label: "Published" },
              { key: "FAILED", label: "Failed" },
              { key: "CANCELLED", label: "Cancelled" },
            ].map((tab) => (
              <button
                key={tab.key}
                onClick={() => setStatusFilter(tab.key)}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                  statusFilter === tab.key
                    ? "bg-slate-900 text-white"
                    : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2">
            <div className="relative">
              <Search className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search title, product, YT ID..."
                className="w-56 rounded-lg border border-slate-200 py-1.5 pl-8 pr-3 text-xs focus:border-emerald-500 focus:outline-none"
              />
            </div>

            <div className="inline-flex rounded-lg border border-slate-200 p-0.5">
              <button
                onClick={() => setViewMode("list")}
                className={`rounded-md p-1.5 ${
                  viewMode === "list" ? "bg-slate-900 text-white" : "text-slate-500"
                }`}
                title="List view"
              >
                <List className="h-3.5 w-3.5" />
              </button>
              <button
                onClick={() => setViewMode("calendar")}
                className={`rounded-md p-1.5 ${
                  viewMode === "calendar" ? "bg-slate-900 text-white" : "text-slate-500"
                }`}
                title="Calendar timeline view"
              >
                <Calendar className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </div>

        {/* Jobs Table / Calendar */}
        {loading ? (
          <div className="rounded-xl border border-slate-200 bg-white p-12 text-center text-sm text-slate-500">
            Loading scheduled uploads...
          </div>
        ) : jobs.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-300 bg-white p-12 text-center">
            <p className="text-sm font-medium text-slate-700">
              No scheduled or published videos match your filter.
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Upload a product video to Cloudflare R2, connect a YouTube channel, and schedule your
              first automated post.
            </p>
            <div className="mt-4 flex justify-center gap-2">
              <Link
                href="/videos"
                className="rounded-lg border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Go to Video Library
              </Link>
              <Link
                href="/scheduler"
                className="rounded-lg bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
              >
                Schedule Upload
              </Link>
            </div>
          </div>
        ) : viewMode === "calendar" ? (
          <div className="space-y-4">
            {calendarGroups.map(([day, dayJobs]) => (
              <div key={day} className="rounded-xl border border-slate-200 bg-white p-4">
                <h3 className="mb-3 text-sm font-bold text-slate-800">{day}</h3>
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {dayJobs.map((job) => (
                    <div
                      key={job.id}
                      className="rounded-lg border border-slate-200 bg-slate-50 p-3 space-y-2"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="text-sm font-semibold text-slate-900 line-clamp-1">
                          {job.title}
                        </div>
                        <StatusBadge status={job.status} />
                      </div>
                      <div className="text-xs text-slate-500">
                        {formatLocal(job.scheduledForUtc, job.timezone)} · {job.youtubeChannel.channelTitle}
                      </div>
                      <div className="flex items-center gap-2 pt-1">
                        <button
                          onClick={() => setPreviewJob(job)}
                          className="text-xs font-semibold text-emerald-700 hover:underline"
                        >
                          Preview
                        </button>
                        {job.youtubeWatchUrl && (
                          <a
                            href={job.youtubeWatchUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="text-xs font-semibold text-indigo-600 hover:underline"
                          >
                            Open YouTube
                          </a>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
            <div className="divide-y divide-slate-200">
              {jobs.map((job) => (
                <div key={job.id} className="p-4 hover:bg-slate-50/60">
                  <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <StatusBadge status={job.status} />
                        <StatusBadge status={job.visibility} />
                        <span className="text-sm font-semibold text-slate-900">{job.title}</span>
                      </div>
                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500">
                        <span>
                          Scheduled:{" "}
                          <strong className="text-slate-700">
                            {formatLocal(job.scheduledForUtc, job.timezone)}
                          </strong>{" "}
                          ({job.timezone})
                        </span>
                        <span>
                          Channel:{" "}
                          <strong className="text-slate-700">{job.youtubeChannel.channelTitle}</strong>
                        </span>
                        {job.product && (
                          <span>
                            Product: <strong className="text-slate-700">{job.product.name}</strong>
                          </span>
                        )}
                        <span>Attempts: {job.attempts}/{job.maxAttempts}</span>
                      </div>
                      {job.lastError && (
                        <div className="rounded-md bg-rose-50 px-2.5 py-1.5 text-xs text-rose-700">
                          Error: {job.lastError}
                        </div>
                      )}
                      {job.youtubeWatchUrl && (
                        <div className="flex flex-wrap items-center gap-2 pt-1">
                          <a
                            href={job.youtubeWatchUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 rounded-md bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700 hover:bg-emerald-100"
                          >
                            <ExternalLink className="h-3 w-3" /> {job.youtubeWatchUrl}
                          </a>
                          <button
                            onClick={() => copyWatchLink(job.id, job.youtubeWatchUrl!)}
                            className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                          >
                            <Copy className="h-3 w-3" />
                            {copiedId === job.id ? "Copied!" : "Copy Link"}
                          </button>
                        </div>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        onClick={() => setPreviewJob(job)}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                      >
                        <Play className="h-3.5 w-3.5 text-emerald-600" /> Preview
                      </button>

                      {["SCHEDULED", "PENDING", "FAILED"].includes(job.status) && (
                        <button
                          onClick={() => openEditModal(job)}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                        >
                          <Edit3 className="h-3.5 w-3.5" /> Edit / Reschedule
                        </button>
                      )}

                      {["SCHEDULED", "PENDING"].includes(job.status) && (
                        <button
                          onClick={() => cancelJob(job.id)}
                          className="inline-flex items-center gap-1 rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1.5 text-xs font-semibold text-amber-800 hover:bg-amber-100"
                        >
                          <XCircle className="h-3.5 w-3.5" /> Cancel
                        </button>
                      )}

                      {["FAILED", "CANCELLED"].includes(job.status) && (
                        <button
                          onClick={() => retryJob(job.id, true)}
                          className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
                        >
                          <RefreshCw className="h-3.5 w-3.5" /> Retry Now
                        </button>
                      )}

                      <button
                        onClick={() =>
                          setExpandedLogsId(expandedLogsId === job.id ? null : job.id)
                        }
                        className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50"
                      >
                        Logs ({job.publishLogs.length})
                      </button>

                      {job.status !== "PROCESSING" && (
                        <button
                          onClick={() => deleteJob(job.id)}
                          title="Delete schedule entry"
                          className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                  </div>

                  {expandedLogsId === job.id && (
                    <div className="mt-3 rounded-lg border border-slate-200 bg-slate-50 p-3">
                      <div className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
                        Execution Audit Trail
                      </div>
                      {job.publishLogs.length === 0 ? (
                        <p className="text-xs text-slate-500">
                          Awaiting scheduled execution window. No worker logs yet.
                        </p>
                      ) : (
                        <div className="space-y-1.5">
                          {job.publishLogs.map((log) => (
                            <div
                              key={log.id}
                              className="flex flex-wrap items-center justify-between gap-2 text-xs"
                            >
                              <div className="flex items-center gap-2">
                                <span className="rounded bg-white px-1.5 py-0.5 font-mono text-[11px] font-semibold text-slate-700 border border-slate-200">
                                  #{log.attempt} {log.outcome}
                                </span>
                                <span className="text-slate-700">{log.message}</span>
                              </div>
                              <span className="text-slate-400">
                                {new Date(log.createdAt).toLocaleString()}
                              </span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Video Preview Modal */}
      {previewJob && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4">
          <div className="w-full max-w-2xl rounded-2xl bg-white p-5 shadow-2xl">
            <div className="mb-3 flex items-center justify-between">
              <div>
                <h3 className="font-bold text-slate-900">{previewJob.title}</h3>
                <p className="text-xs text-slate-500">
                  Source: {previewJob.videoAsset.originalFilename} ({previewJob.videoAsset.storageKey})
                </p>
              </div>
              <button
                onClick={() => setPreviewJob(null)}
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <video
              controls
              className="max-h-[420px] w-full rounded-xl bg-black"
              src={`/api/storage/stream?key=${encodeURIComponent(previewJob.videoAsset.storageKey)}`}
            />
            <div className="mt-3 text-xs text-slate-600 whitespace-pre-wrap">
              {previewJob.description || "No description set."}
            </div>
          </div>
        </div>
      )}

      {/* Edit / Reschedule Modal */}
      {editJob && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4">
          <form
            onSubmit={saveEdit}
            className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-slate-900">Edit &amp; Reschedule Upload</h3>
              <button
                type="button"
                onClick={() => setEditJob(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">
                YouTube Video Title
              </label>
              <input
                type="text"
                required
                maxLength={100}
                value={editTitle}
                onChange={(e) => setEditTitle(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">
                Description
              </label>
              <textarea
                rows={4}
                value={editDesc}
                onChange={(e) => setEditDesc(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600">
                  Publish Date &amp; Time
                </label>
                <input
                  type="datetime-local"
                  required
                  value={editDateTime}
                  onChange={(e) => setEditDateTime(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600">Timezone</label>
                <select
                  value={editTimezone}
                  onChange={(e) => setEditTimezone(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                >
                  {SUPPORTED_TIMEZONES.map((tz) => (
                    <option key={tz.value} value={tz.value}>
                      {tz.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">
                Visibility Status
              </label>
              <select
                value={editVisibility}
                onChange={(e) => setEditVisibility(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                <option value="PUBLIC">Public</option>
                <option value="UNLISTED">Unlisted</option>
                <option value="PRIVATE">Private</option>
              </select>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditJob(null)}
                className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingEdit}
                className="rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
              >
                {savingEdit ? "Saving..." : "Save Changes"}
              </button>
            </div>
          </form>
        </div>
      )}
    </AppShell>
  );
}
