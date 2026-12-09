"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  CalendarClock,
  Edit3,
  Film,
  Image as ImageIcon,
  Trash2,
  UploadCloud,
  X,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { StatusBadge } from "@/components/StatusBadge";

interface ProductOption {
  id: string;
  name: string;
  sku?: string | null;
  youtubeTitle: string;
  description: string;
  tags: string[];
  defaultVisibility: string;
}

interface VideoAssetItem {
  id: string;
  projectId: string;
  productId?: string | null;
  title: string;
  description: string;
  tags: string[];
  youtubeCategoryId: string;
  visibility: string;
  originalFilename: string;
  mimeType: string;
  sizeBytes: number;
  storageKey: string;
  storageDriver: string;
  thumbnailKey?: string | null;
  createdAt: string;
  product?: { id: string; name: string; sku?: string | null } | null;
  _count: { scheduledJobs: number };
}

function uploadWithProgress(
  url: string,
  method: string,
  headers: Record<string, string>,
  file: File,
  onProgress: (pct: number) => void
): Promise<void> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open(method, url, true);
    for (const [k, v] of Object.entries(headers)) {
      xhr.setRequestHeader(k, v);
    }
    xhr.upload.onprogress = (ev) => {
      if (ev.lengthComputable) {
        onProgress(Math.round((ev.loaded / ev.total) * 100));
      }
    };
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) resolve();
      else reject(new Error(`Upload failed with HTTP ${xhr.status}`));
    };
    xhr.onerror = () => reject(new Error("Network error during upload to storage"));
    xhr.send(file);
  });
}

export default function VideosPage() {
  const [projectId, setProjectId] = useState("");
  const [videos, setVideos] = useState<VideoAssetItem[]>([]);
  const [products, setProducts] = useState<ProductOption[]>([]);
  const [filterProductId, setFilterProductId] = useState("");
  const [loading, setLoading] = useState(true);
  const [banner, setBanner] = useState("");

  // Upload form
  const [videoFile, setVideoFile] = useState<File | null>(null);
  const [thumbFile, setThumbFile] = useState<File | null>(null);
  const [selectedProductId, setSelectedProductId] = useState("");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [tagsText, setTagsText] = useState("");
  const [visibility, setVisibility] = useState("PUBLIC");
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);

  // Edit metadata modal
  const [editingVideo, setEditingVideo] = useState<VideoAssetItem | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editDesc, setEditDesc] = useState("");
  const [editTags, setEditTags] = useState("");
  const [editVisibility, setEditVisibility] = useState("PUBLIC");

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams();
      if (projectId) qs.set("projectId", projectId);
      if (filterProductId) qs.set("productId", filterProductId);

      const prodQs = projectId ? `?projectId=${encodeURIComponent(projectId)}` : "";

      const [vidRes, prodRes] = await Promise.all([
        fetch(`/api/videos?${qs.toString()}`, { cache: "no-store" }),
        fetch(`/api/products${prodQs}`, { cache: "no-store" }),
      ]);
      if (vidRes.ok) {
        const d = await vidRes.json();
        setVideos(d.videos ?? []);
      }
      if (prodRes.ok) {
        const d = await prodRes.json();
        setProducts(d.products ?? []);
      }
    } finally {
      setLoading(false);
    }
  }, [projectId, filterProductId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const onSelectProductForUpload = (pid: string) => {
    setSelectedProductId(pid);
    const prod = products.find((p) => p.id === pid);
    if (prod) {
      if (!title) setTitle(prod.youtubeTitle);
      if (!description) setDescription(prod.description);
      if (!tagsText && prod.tags.length > 0) setTagsText(prod.tags.join(", "));
      setVisibility(prod.defaultVisibility);
    }
  };

  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!projectId) {
      setBanner("Select or create a project first.");
      return;
    }
    if (!videoFile) {
      setBanner("Choose an externally generated video file (.mp4, .mov, .webm).");
      return;
    }

    setUploading(true);
    setProgress(0);
    setBanner("");

    try {
      // 1. Presign video upload
      const presignRes = await fetch("/api/uploads/presign", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          projectId,
          kind: "video",
          filename: videoFile.name,
          mimeType: videoFile.type || "video/mp4",
          sizeBytes: videoFile.size,
        }),
      });
      const presign = await presignRes.json();
      if (!presignRes.ok) {
        setBanner(presign.error || "Presign failed.");
        return;
      }

      // 2. Upload video directly to Cloudflare R2 (or local storage driver)
      await uploadWithProgress(
        presign.uploadUrl,
        presign.method,
        presign.headers,
        videoFile,
        setProgress
      );

      // 3. Optional thumbnail upload
      let thumbnailKey: string | null = null;
      let thumbnailMimeType: string | null = null;
      if (thumbFile) {
        const tPresignRes = await fetch("/api/uploads/presign", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            projectId,
            kind: "thumbnail",
            filename: thumbFile.name,
            mimeType: thumbFile.type || "image/jpeg",
            sizeBytes: thumbFile.size,
          }),
        });
        const tPresign = await tPresignRes.json();
        if (tPresignRes.ok) {
          await uploadWithProgress(
            tPresign.uploadUrl,
            tPresign.method,
            tPresign.headers,
            thumbFile,
            () => {}
          );
          thumbnailKey = tPresign.key;
          thumbnailMimeType = thumbFile.type || "image/jpeg";
        }
      }

      // 4. Register VideoAsset metadata in PostgreSQL
      const tags = tagsText
        .split(",")
        .map((t) => t.trim())
        .filter(Boolean);

      const regRes = await fetch("/api/videos", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          projectId,
          productId: selectedProductId || null,
          title: title || videoFile.name,
          description,
          tags,
          visibility,
          originalFilename: videoFile.name,
          mimeType: videoFile.type || "video/mp4",
          sizeBytes: videoFile.size,
          storageKey: presign.key,
          storageDriver: presign.driver,
          thumbnailKey,
          thumbnailMimeType,
        }),
      });
      const regData = await regRes.json();
      if (!regRes.ok) {
        setBanner(regData.error || "Failed to save video metadata.");
        return;
      }

      setBanner(`Uploaded "${regData.video.title}" to ${presign.driver.toUpperCase()} storage.`);
      setVideoFile(null);
      setThumbFile(null);
      setTitle("");
      setDescription("");
      setTagsText("");
      await loadData();
    } catch (err) {
      setBanner(err instanceof Error ? err.message : "Upload failed.");
    } finally {
      setUploading(false);
    }
  };

  const attachThumbnailToVideo = async (vid: VideoAssetItem, file: File | null) => {
    if (!file) return;
    const tPresignRes = await fetch("/api/uploads/presign", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        projectId: vid.projectId,
        kind: "thumbnail",
        filename: file.name,
        mimeType: file.type || "image/jpeg",
        sizeBytes: file.size,
      }),
    });
    const tPresign = await tPresignRes.json();
    if (!tPresignRes.ok) {
      setBanner(tPresign.error || "Thumbnail presign failed.");
      return;
    }
    await uploadWithProgress(tPresign.uploadUrl, tPresign.method, tPresign.headers, file, () => {});
    await fetch(`/api/videos/${vid.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        thumbnailKey: tPresign.key,
        thumbnailMimeType: file.type || "image/jpeg",
      }),
    });
    setBanner("Custom thumbnail updated.");
    await loadData();
  };

  const openEdit = (v: VideoAssetItem) => {
    setEditingVideo(v);
    setEditTitle(v.title);
    setEditDesc(v.description);
    setEditTags(v.tags.join(", "));
    setEditVisibility(v.visibility);
  };

  const saveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingVideo) return;
    const tags = editTags
      .split(",")
      .map((t) => t.trim())
      .filter(Boolean);
    const res = await fetch(`/api/videos/${editingVideo.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: editTitle,
        description: editDesc,
        tags,
        visibility: editVisibility,
      }),
    });
    if (res.ok) {
      setEditingVideo(null);
      setBanner("Video metadata updated.");
      await loadData();
    }
  };

  const deleteVideo = async (id: string) => {
    const res = await fetch(`/api/videos/${id}`, { method: "DELETE" });
    const data = await res.json();
    if (!res.ok) {
      setBanner(data.error || "Failed to delete video.");
      return;
    }
    setBanner("Video asset removed from storage and library.");
    await loadData();
  };

  return (
    <AppShell activeProjectId={projectId} onProjectChange={setProjectId}>
      <div className="space-y-6">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
              Video Library &amp; Cloudflare R2 Storage
            </h1>
            <p className="text-sm text-slate-500">
              Upload externally generated product videos (.mp4, .mov, .webm), attach custom
              thumbnails, preview in-browser, and organize by product.
            </p>
          </div>
          <select
            value={filterProductId}
            onChange={(e) => setFilterProductId(e.target.value)}
            className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700"
          >
            <option value="">All Products</option>
            {products.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </div>

        {banner && (
          <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm text-emerald-800">
            {banner}
          </div>
        )}

        <div className="grid gap-6 lg:grid-cols-3">
          {/* Upload Panel */}
          <form
            onSubmit={handleUpload}
            className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-3 h-fit"
          >
            <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
              <UploadCloud className="h-4 w-4 text-emerald-600" /> Upload External Video
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">
                Link to Product (Optional)
              </label>
              <select
                value={selectedProductId}
                onChange={(e) => onSelectProductForUpload(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm"
              >
                <option value="">Standalone Project Video</option>
                {products.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">
                Video File (.mp4, .mov, .webm) *
              </label>
              <input
                type="file"
                required
                accept="video/mp4,video/quicktime,video/webm,video/x-m4v"
                onChange={(e) => setVideoFile(e.target.files?.[0] ?? null)}
                className="block w-full text-xs text-slate-600 file:mr-3 file:rounded-lg file:border-0 file:bg-slate-900 file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-white hover:file:bg-slate-800"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">
                Custom Thumbnail (Optional JPEG/PNG/WebP)
              </label>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={(e) => setThumbFile(e.target.files?.[0] ?? null)}
                className="block w-full text-xs text-slate-600 file:mr-3 file:rounded-lg file:border-0 file:bg-slate-100 file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-slate-700"
              />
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
                placeholder="Summer Lawn 3-Piece Review | Rs. 2,999"
                className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">
                Description
              </label>
              <textarea
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Product specs, exact PKR pricing, COD link..."
                className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600">Tags</label>
                <input
                  type="text"
                  value={tagsText}
                  onChange={(e) => setTagsText(e.target.value)}
                  placeholder="lawn, pret, cod"
                  className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600">
                  Visibility
                </label>
                <select
                  value={visibility}
                  onChange={(e) => setVisibility(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                >
                  <option value="PUBLIC">Public</option>
                  <option value="UNLISTED">Unlisted</option>
                  <option value="PRIVATE">Private</option>
                </select>
              </div>
            </div>

            {uploading && (
              <div className="space-y-1">
                <div className="flex justify-between text-xs font-medium text-slate-600">
                  <span>Uploading to storage...</span>
                  <span>{progress}%</span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                  <div
                    className="h-full bg-emerald-600 transition-all"
                    style={{ width: `${progress}%` }}
                  />
                </div>
              </div>
            )}

            <button
              type="submit"
              disabled={uploading}
              className="w-full rounded-lg bg-emerald-600 py-2 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
            >
              {uploading ? `Uploading (${progress}%)...` : "Upload Video to R2"}
            </button>
          </form>

          {/* Video Cards */}
          <div className="lg:col-span-2 space-y-4">
            {loading ? (
              <div className="rounded-xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
                Loading video library...
              </div>
            ) : videos.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center">
                <Film className="mx-auto h-8 w-8 text-slate-400" />
                <p className="mt-2 text-sm font-medium text-slate-700">No videos uploaded yet</p>
                <p className="mt-1 text-xs text-slate-500">
                  Generate your product promo video externally, then upload the .mp4/.mov/.webm on
                  the left.
                </p>
              </div>
            ) : (
              videos.map((v) => (
                <div
                  key={v.id}
                  className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm space-y-3"
                >
                  <div className="grid gap-4 sm:grid-cols-5">
                    <div className="sm:col-span-2">
                      <video
                        controls
                        preload="metadata"
                        poster={
                          v.thumbnailKey
                            ? `/api/storage/stream?key=${encodeURIComponent(v.thumbnailKey)}`
                            : undefined
                        }
                        className="h-44 w-full rounded-xl bg-black object-contain"
                        src={`/api/storage/stream?key=${encodeURIComponent(v.storageKey)}`}
                      />
                    </div>

                    <div className="sm:col-span-3 flex flex-col justify-between space-y-2">
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <StatusBadge status={v.visibility} />
                          <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-600 uppercase">
                            {v.storageDriver}
                          </span>
                          {v.product && (
                            <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-700">
                              {v.product.name}
                            </span>
                          )}
                        </div>
                        <h3 className="text-base font-bold text-slate-900">{v.title}</h3>
                        <p className="text-xs text-slate-500 line-clamp-2">
                          {v.description || "No description"}
                        </p>
                        <div className="text-[11px] text-slate-400">
                          {v.originalFilename} · {(v.sizeBytes / (1024 * 1024)).toFixed(2)} MB ·{" "}
                          {v._count.scheduledJobs} schedule(s)
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 pt-2">
                        <Link
                          href={`/scheduler?videoId=${encodeURIComponent(v.id)}`}
                          className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
                        >
                          <CalendarClock className="h-3.5 w-3.5" /> Schedule
                        </Link>
                        <button
                          onClick={() => openEdit(v)}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                        >
                          <Edit3 className="h-3.5 w-3.5" /> Edit Metadata
                        </button>
                        <label className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50">
                          <ImageIcon className="h-3.5 w-3.5" />
                          {v.thumbnailKey ? "Replace Thumb" : "Add Thumb"}
                          <input
                            type="file"
                            accept="image/jpeg,image/png,image/webp"
                            className="hidden"
                            onChange={(e) =>
                              attachThumbnailToVideo(v, e.target.files?.[0] ?? null)
                            }
                          />
                        </label>
                        <button
                          onClick={() => deleteVideo(v.id)}
                          className="ml-auto rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                          title="Delete video"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Edit Metadata Modal */}
      {editingVideo && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4">
          <form
            onSubmit={saveEdit}
            className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-slate-900">Edit Video Metadata</h3>
              <button
                type="button"
                onClick={() => setEditingVideo(null)}
                className="p-1 text-slate-400"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">Title</label>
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
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600">Tags</label>
                <input
                  type="text"
                  value={editTags}
                  onChange={(e) => setEditTags(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600">
                  Visibility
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
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditingVideo(null)}
                className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white"
              >
                Save Metadata
              </button>
            </div>
          </form>
        </div>
      )}
    </AppShell>
  );
}
