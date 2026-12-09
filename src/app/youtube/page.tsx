"use client";

import React, { useCallback, useEffect, useState } from "react";
import { AlertCircle, CheckCircle2, RefreshCw, ShieldCheck, Trash2, Youtube } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { StatusBadge } from "@/components/StatusBadge";

interface ConnectedChannel {
  id: string;
  channelId: string;
  channelTitle: string;
  channelHandle?: string | null;
  googleAccountEmail?: string | null;
  thumbnailUrl?: string | null;
  subscriberCount?: string | null;
  scopes: string[];
  tokenExpiresAt?: string | null;
  status: string;
  lastError?: string | null;
  lastRefreshedAt?: string | null;
  _count: { scheduledJobs: number };
}

export default function YouTubePage() {
  const [channels, setChannels] = useState<ConnectedChannel[]>([]);
  const [oauthConfigured, setOauthConfigured] = useState(true);
  const [loading, setLoading] = useState(true);
  const [banner, setBanner] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  const loadChannels = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/youtube/channels", { cache: "no-store" });
      if (res.ok) {
        const d = await res.json();
        setChannels(d.channels ?? []);
        setOauthConfigured(Boolean(d.oauthConfigured));
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const connected = params.get("connected");
    const err = params.get("error");
    if (connected) {
      setBanner({
        type: "ok",
        text: `Connected YouTube channel "${connected}" via Google OAuth 2.0.`,
      });
    } else if (err) {
      setBanner({ type: "err", text: err });
    }
    loadChannels();
  }, [loadChannels]);

  const testRefresh = async (id: string) => {
    const res = await fetch(`/api/youtube/channels/${id}/refresh`, { method: "POST" });
    const data = await res.json();
    if (res.ok) {
      setBanner({
        type: "ok",
        text: data.tokenRefreshed
          ? "Access token refreshed & rotated securely."
          : "Access token is valid and active.",
      });
    } else {
      setBanner({ type: "err", text: data.error || "Token refresh failed." });
    }
    await loadChannels();
  };

  const disconnectChannel = async (id: string) => {
    const res = await fetch(`/api/youtube/channels/${id}`, { method: "DELETE" });
    if (res.ok) {
      setBanner({ type: "ok", text: "YouTube channel disconnected." });
      await loadChannels();
    }
  };

  return (
    <AppShell>
      <div className="space-y-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
              YouTube Channel Integration (Google OAuth 2.0)
            </h1>
            <p className="text-sm text-slate-500">
              Authorize YouTube channels with offline refresh tokens encrypted at rest (AES-256-GCM)
              for automated publishing.
            </p>
          </div>

          <a
            href="/api/oauth/google/start"
            className="inline-flex items-center gap-2 rounded-lg bg-rose-600 px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-rose-700"
          >
            <Youtube className="h-4 w-4" /> Connect YouTube Channel
          </a>
        </div>

        {!oauthConfigured && (
          <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900 space-y-1">
            <div className="font-bold flex items-center gap-1.5">
              <AlertCircle className="h-4 w-4" /> Google OAuth Credentials Required
            </div>
            <p className="text-xs">
              Configure <code>GOOGLE_CLIENT_ID</code>, <code>GOOGLE_CLIENT_SECRET</code>, and{" "}
              <code>GOOGLE_REDIRECT_URI</code> in <code>.env</code> (with YouTube Data API v3
              enabled in Google Cloud Console) to authorize live channels.
            </p>
          </div>
        )}

        {banner && (
          <div
            className={`flex items-center gap-2 rounded-xl border px-4 py-3 text-sm ${
              banner.type === "ok"
                ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                : "border-rose-200 bg-rose-50 text-rose-800"
            }`}
          >
            {banner.type === "ok" ? (
              <CheckCircle2 className="h-4 w-4 flex-shrink-0" />
            ) : (
              <AlertCircle className="h-4 w-4 flex-shrink-0" />
            )}
            <span>{banner.text}</span>
          </div>
        )}

        {loading ? (
          <div className="rounded-xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
            Loading connected YouTube channels...
          </div>
        ) : channels.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center space-y-3">
            <Youtube className="mx-auto h-10 w-10 text-rose-500" />
            <h2 className="text-base font-bold text-slate-900">No YouTube Channels Connected</h2>
            <p className="mx-auto max-w-md text-xs text-slate-500">
              Click &ldquo;Connect YouTube Channel&rdquo; to complete Google&apos;s OAuth 2.0
              consent flow with <code>youtube.upload</code> and <code>youtube.readonly</code>{" "}
              permissions.
            </p>
          </div>
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {channels.map((ch) => (
              <div
                key={ch.id}
                className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-4"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    {ch.thumbnailUrl ? (
                      <img
                        src={ch.thumbnailUrl}
                        alt={ch.channelTitle}
                        className="h-12 w-12 rounded-full border border-slate-200 object-cover"
                      />
                    ) : (
                      <div className="flex h-12 w-12 items-center justify-center rounded-full bg-rose-100 text-rose-600">
                        <Youtube className="h-6 w-6" />
                      </div>
                    )}
                    <div>
                      <h3 className="font-bold text-slate-900">{ch.channelTitle}</h3>
                      <div className="text-xs text-slate-500">
                        {ch.channelHandle || ch.channelId}{" "}
                        {ch.googleAccountEmail ? `· ${ch.googleAccountEmail}` : ""}
                      </div>
                    </div>
                  </div>
                  <StatusBadge status={ch.status} />
                </div>

                <div className="grid grid-cols-2 gap-3 rounded-xl bg-slate-50 p-3 text-xs">
                  <div>
                    <div className="text-slate-400">Channel ID</div>
                    <div className="font-mono font-medium text-slate-800 truncate">
                      {ch.channelId}
                    </div>
                  </div>
                  <div>
                    <div className="text-slate-400">Scheduled Jobs</div>
                    <div className="font-semibold text-slate-800">
                      {ch._count.scheduledJobs} jobs
                    </div>
                  </div>
                </div>

                {ch.lastError && (
                  <div className="rounded-lg bg-rose-50 px-3 py-2 text-xs text-rose-700">
                    Token issue: {ch.lastError}
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
                  <div className="flex items-center gap-1.5 text-[11px] text-slate-500">
                    <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
                    Tokens encrypted at rest (AES-256-GCM)
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => testRefresh(ch.id)}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      <RefreshCw className="h-3.5 w-3.5" /> Verify / Refresh
                    </button>
                    {["EXPIRED", "REVOKED"].includes(ch.status) && (
                      <a
                        href="/api/oauth/google/start"
                        className="rounded-lg bg-rose-600 px-2.5 py-1.5 text-xs font-semibold text-white"
                      >
                        Reconnect
                      </a>
                    )}
                    <button
                      onClick={() => disconnectChannel(ch.id)}
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                      title="Disconnect channel"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </AppShell>
  );
}
