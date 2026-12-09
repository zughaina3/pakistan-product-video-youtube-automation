"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { CalendarClock, Clock, Sparkles, Youtube } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { StatusBadge } from "@/components/StatusBadge";
import { SUPPORTED_TIMEZONES } from "@/lib/env";

interface VideoOption {
  id: string;
  productId?: string | null;
  title: string;
  description: string;
  tags: string[];
  visibility: string;
  originalFilename: string;
}

interface ChannelOption {
  id: string;
  channelTitle: string;
  channelHandle?: string | null;
  status: string;
}

interface UpcomingJob {
  id: string;
  title: string;
  status: string;
  visibility: string;
  scheduledForUtc: string;
  timezone: string;
  youtubeChannel: { channelTitle: string };
}

function defaultKarachiSlot(): string {
  const future = new Date(Date.now() + 60 * 60 * 1000);
  return new Intl.DateTimeFormat("sv-SE", {
    timeZone: "Asia/Karachi",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  })
    .format(future)
    .replace(" ", "T");
}

export default function SchedulerPage() {
  const [projectId, setProjectId] = useState("");
  const [videos, setVideos] = useState<VideoOption[]>([]);
  const [channels, setChannels] = useState<ChannelOption[]>([]);
  const [jobs, setJobs] = useState<UpcomingJob[]>([]);
  const [banner, setBanner] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const [videoAssetId, setVideoAssetId] = useState("");
  const [youtubeChannelId, setYoutubeChannelId] = useState("");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [tagsText, setTagsText] = useState("");
  const [visibility, setVisibility] = useState("PUBLIC");
  const [localDateTime, setLocalDateTime] = useState(defaultKarachiSlot);
  const [timezone, setTimezone] = useState("Asia/Karachi");
  const [useYouTubeNativeSchedule, setUseYouTubeNativeSchedule] = useState(false);

  const loadData = useCallback(async () => {
    const qs = projectId ? `?projectId=${encodeURIComponent(projectId)}` : "";
    const [vidRes, chRes, jobRes] = await Promise.all([
      fetch(`/api/videos${qs}`, { cache: "no-store" }),
      fetch("/api/youtube/channels", { cache: "no-store" }),
      fetch(`/api/schedules${qs}`, { cache: "no-store" }),
    ]);

    if (vidRes.ok) {
      const d = await vidRes.json();
      const list: VideoOption[] = d.videos ?? [];
      setVideos(list);
      const urlParamVid =
        typeof window !== "undefined"
          ? new URLSearchParams(window.location.search).get("videoId")
          : null;
      const target = list.find((v) => v.id === urlParamVid) ?? list[0];
      if (target && !videoAssetId) {
        setVideoAssetId(target.id);
        setTitle(target.title);
        setDescription(target.description);
        setTagsText(target.tags.join(", "));
        setVisibility(target.visibility);
      }
    }

    if (chRes.ok) {
      const d = await chRes.json();
      const list: ChannelOption[] = d.channels ?? [];
      setChannels(list);
      if (list[0] && !youtubeChannelId) {
        setYoutubeChannelId(list[0].id);
      }
    }

    if (jobRes.ok) {
      const d = await jobRes.json();
      setJobs(d.jobs ?? []);
    }
  }, [projectId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const onSelectVideo = (id: string) => {
    setVideoAssetId(id);
    const v = videos.find((x) => x.id === id);
    if (v) {
      setTitle(v.title);
      setDescription(v.description);
      setTagsText(v.tags.join(", "));
      setVisibility(v.visibility);
    }
  };

  const handleSchedule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!projectId) {
      setBanner("Select an active project first.");
      return;
    }
    setSubmitting(true);
    setBanner("");

    try {
      const tags = tagsText
        .split(",")
        .map((t) => t.trim())
        .filter(Boolean);

      const res = await fetch("/api/schedules", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          projectId,
          videoAssetId,
          youtubeChannelId,
          title,
          description,
          tags,
          visibility,
          useYouTubeNativeSchedule,
          localDateTime,
          timezone,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setBanner(data.error || "Failed to schedule upload.");
        return;
      }
      setBanner(
        `Scheduled "${data.job.title}" for ${localDateTime} (${timezone}). Background worker will upload automatically.`
      );
      await loadData();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AppShell activeProjectId={projectId} onProjectChange={setProjectId}>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Automated Video Scheduler
          </h1>
          <p className="text-sm text-slate-500">
            Select an uploaded R2 video, connect your YouTube channel, and pick a PKT / local
            publishing slot.
          </p>
        </div>

        {banner && (
          <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm text-emerald-800">
            {banner}
          </div>
        )}

        <div className="grid gap-6 lg:grid-cols-3">
          <form
            onSubmit={handleSchedule}
            className="lg:col-span-2 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-4"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <CalendarClock className="h-4 w-4 text-emerald-600" /> Schedule Configuration
              </h2>
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-3 py-1 text-xs font-medium text-emerald-700">
                <Sparkles className="h-3.5 w-3.5" /> Project 1/3 Prime Window: 18:00–23:00 PKT
              </span>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600">
                  Video Asset (R2) *
                </label>
                <select
                  required
                  value={videoAssetId}
                  onChange={(e) => onSelectVideo(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                >
                  <option value="">Select video...</option>
                  {videos.map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.title} ({v.originalFilename})
                    </option>
                  ))}
                </select>
                {videos.length === 0 && (
                  <Link href="/videos" className="mt-1 inline-block text-xs text-emerald-700 underline">
                    Upload a video first
                  </Link>
                )}
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600">
                  Target YouTube Channel *
                </label>
                <select
                  required
                  value={youtubeChannelId}
                  onChange={(e) => setYoutubeChannelId(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                >
                  <option value="">Select YouTube channel...</option>
                  {channels.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.channelTitle} ({c.status})
                    </option>
                  ))}
                </select>
                {channels.length === 0 && (
                  <Link href="/youtube" className="mt-1 inline-block text-xs text-emerald-700 underline">
                    Connect Google/YouTube OAuth first
                  </Link>
                )}
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600">
                  Publish Date &amp; Time *
                </label>
                <input
                  type="datetime-local"
                  required
                  value={localDateTime}
                  onChange={(e) => setLocalDateTime(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600">
                  Timezone *
                </label>
                <select
                  value={timezone}
                  onChange={(e) => setTimezone(e.target.value)}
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
                YouTube Title *
              </label>
              <input
                type="text"
                required
                maxLength={100}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">
                Description
              </label>
              <textarea
                rows={4}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600">
                  Tags (comma-separated)
                </label>
                <input
                  type="text"
                  value={tagsText}
                  onChange={(e) => setTagsText(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600">
                  YouTube Visibility
                </label>
                <select
                  value={visibility}
                  onChange={(e) => setVisibility(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                >
                  <option value="PUBLIC">Public</option>
                  <option value="UNLISTED">Unlisted</option>
                  <option value="PRIVATE">Private</option>
                </select>
              </div>
            </div>

            <label className="flex items-center gap-2 text-xs text-slate-600">
              <input
                type="checkbox"
                checked={useYouTubeNativeSchedule}
                onChange={(e) => setUseYouTubeNativeSchedule(e.target.checked)}
                className="rounded border-slate-300 text-emerald-600"
              />
              Also pass YouTube native <code>status.publishAt</code> (uploads as private until
              timestamp when in future)
            </label>

            <button
              type="submit"
              disabled={submitting || !videoAssetId || !youtubeChannelId}
              className="w-full rounded-lg bg-emerald-600 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
            >
              {submitting ? "Scheduling..." : "Schedule Automated YouTube Upload"}
            </button>
          </form>

          {/* Upcoming Queue Sidebar */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-4 h-fit">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <Clock className="h-4 w-4 text-indigo-600" /> Scheduled Queue
              </h3>
              <Link href="/" className="text-xs font-semibold text-emerald-700 hover:underline">
                Full Dashboard
              </Link>
            </div>

            {jobs.length === 0 ? (
              <p className="text-xs text-slate-400">No jobs scheduled for this project yet.</p>
            ) : (
              <div className="space-y-2.5">
                {jobs.slice(0, 8).map((j) => (
                  <div
                    key={j.id}
                    className="rounded-xl border border-slate-200 bg-slate-50 p-3 space-y-1"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate text-xs font-semibold text-slate-900">
                        {j.title}
                      </span>
                      <StatusBadge status={j.status} />
                    </div>
                    <div className="flex items-center justify-between text-[11px] text-slate-500">
                      <span className="flex items-center gap-1">
                        <Youtube className="h-3 w-3 text-rose-500" />
                        {j.youtubeChannel.channelTitle}
                      </span>
                      <span>
                        {new Intl.DateTimeFormat("en-PK", {
                          timeZone: j.timezone || "Asia/Karachi",
                          month: "short",
                          day: "2-digit",
                          hour: "2-digit",
                          minute: "2-digit",
                        }).format(new Date(j.scheduledForUtc))}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </AppShell>
  );
}
