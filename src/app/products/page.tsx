"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  ImagePlus,
  PackagePlus,
  Trash2,
  MessageSquare,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { StatusBadge } from "@/components/StatusBadge";

interface ProductImageItem {
  id: string;
  angle: string;
  label?: string | null;
  storageKey: string;
  sortOrder: number;
}

interface ProductItem {
  id: string;
  projectId: string;
  name: string;
  sku?: string | null;
  category: string;
  targetPricePkr?: number | null;
  offerText?: string | null;
  codAvailable: boolean;
  youtubeTitle: string;
  description: string;
  tags: string[];
  defaultVisibility: string;
  images: ProductImageItem[];
  budgetCampaign?: { id: string; campaignName: string; blendedRoas: number } | null;
  audienceSegment?: { id: string; segmentName: string; copyGuidance: string } | null;
  project1Video?: {
    videoId: string;
    brand: string;
    title: string;
    views: number;
    _count?: { comments: number };
  } | null;
}

const ANGLE_OPTIONS = [
  "FRONT",
  "BACK",
  "LEFT_SIDE",
  "RIGHT_SIDE",
  "CLOSEUP",
  "LIFESTYLE",
  "PACKAGING",
  "OTHER",
];

export default function ProductsPage() {
  const [projectId, setProjectId] = useState("");
  const [products, setProducts] = useState<ProductItem[]>([]);
  const [campaigns, setCampaigns] = useState<Array<{ id: string; campaignName: string }>>([]);
  const [segments, setSegments] = useState<Array<{ id: string; segmentName: string }>>([]);
  const [p1Videos, setP1Videos] = useState<
    Array<{ videoId: string; brand: string; title: string; views: number }>
  >([]);
  const [loading, setLoading] = useState(true);
  const [banner, setBanner] = useState("");

  // New Product form
  const [name, setName] = useState("");
  const [sku, setSku] = useState("");
  const [category, setCategory] = useState("Lawn 3-Piece Unstitched");
  const [targetPricePkr, setTargetPricePkr] = useState("");
  const [offerText, setOfferText] = useState("Free 48h COD Delivery");
  const [codAvailable, setCodAvailable] = useState(true);
  const [youtubeTitle, setYoutubeTitle] = useState("");
  const [description, setDescription] = useState("");
  const [tagsText, setTagsText] = useState("PakistaniFashion, SummerLawn, Pret2026");
  const [defaultVisibility, setDefaultVisibility] = useState("PUBLIC");
  const [budgetCampaignId, setBudgetCampaignId] = useState("");
  const [audienceSegmentId, setAudienceSegmentId] = useState("");
  const [project1VideoId, setProject1VideoId] = useState("");
  const [creating, setCreating] = useState(false);

  // Per-product angle upload state
  const [angleChoice, setAngleChoice] = useState<Record<string, string>>({});
  const [uploadingFor, setUploadingFor] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const qs = projectId ? `?projectId=${encodeURIComponent(projectId)}` : "";
      const [prodRes, phaseRes] = await Promise.all([
        fetch(`/api/products${qs}`, { cache: "no-store" }),
        fetch("/api/phases?take=50", { cache: "no-store" }),
      ]);
      if (prodRes.ok) {
        const d = await prodRes.json();
        setProducts(d.products ?? []);
      }
      if (phaseRes.ok) {
        const d = await phaseRes.json();
        setCampaigns(d.phase2?.budgetCampaigns ?? []);
        setSegments(d.phase3?.audienceSegments ?? []);
        setP1Videos(d.phase1?.videos ?? []);
      }
    } finally {
      setLoading(false);
    }
  }, [projectId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const createProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!projectId) {
      setBanner("Select or create a project first.");
      return;
    }
    setCreating(true);
    try {
      const tags = tagsText
        .split(",")
        .map((t) => t.trim())
        .filter(Boolean);
      const res = await fetch("/api/products", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          projectId,
          name,
          sku: sku || null,
          category,
          targetPricePkr: targetPricePkr ? Number.parseInt(targetPricePkr, 10) : null,
          offerText: offerText || null,
          codAvailable,
          youtubeTitle,
          description,
          tags,
          defaultVisibility,
          budgetCampaignId: budgetCampaignId || null,
          audienceSegmentId: audienceSegmentId || null,
          project1VideoId: project1VideoId || null,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setBanner(data.error || "Failed to create product.");
        return;
      }
      setBanner(`Product "${data.product.name}" created. Now upload multi-angle images below!`);
      setName("");
      setSku("");
      setYoutubeTitle("");
      setDescription("");
      await loadData();
    } finally {
      setCreating(false);
    }
  };

  const uploadAngleImage = async (product: ProductItem, files: FileList | null) => {
    if (!files || files.length === 0) return;
    setUploadingFor(product.id);
    const angle = angleChoice[product.id] ?? "FRONT";

    try {
      for (const file of Array.from(files)) {
        // 1. Request presigned R2 URL (or local dev fallback URL)
        const presignRes = await fetch("/api/uploads/presign", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            projectId: product.projectId,
            kind: "image",
            filename: file.name,
            mimeType: file.type,
            sizeBytes: file.size,
          }),
        });
        const presign = await presignRes.json();
        if (!presignRes.ok) {
          setBanner(presign.error || "Failed to initialize image upload.");
          return;
        }

        const putRes = await fetch(presign.uploadUrl, {
          method: presign.method,
          headers: presign.headers,
          body: file,
        });
        if (!putRes.ok) {
          setBanner("Storage upload failed for image.");
          return;
        }

        const saveRes = await fetch(`/api/products/${product.id}/images`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            angle,
            label: file.name,
            storageKey: presign.key,
            storageDriver: presign.driver,
            mimeType: file.type,
            sizeBytes: file.size,
          }),
        });
        if (!saveRes.ok) {
          const err = await saveRes.json();
          setBanner(err.error || "Failed to register product angle image.");
          return;
        }
      }
      setBanner("Multi-angle image(s) uploaded.");
      await loadData();
    } finally {
      setUploadingFor(null);
    }
  };

  const moveImage = async (product: ProductItem, index: number, direction: -1 | 1) => {
    const targetIdx = index + direction;
    if (targetIdx < 0 || targetIdx >= product.images.length) return;
    const copy = [...product.images];
    const [item] = copy.splice(index, 1);
    copy.splice(targetIdx, 0, item);

    await fetch(`/api/products/${product.id}/images/reorder`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ orderedIds: copy.map((i) => i.id) }),
    });
    await loadData();
  };

  const deleteImage = async (productId: string, imageId: string) => {
    await fetch(`/api/products/${productId}/images/${imageId}`, { method: "DELETE" });
    await loadData();
  };

  const deleteProduct = async (productId: string) => {
    await fetch(`/api/products/${productId}`, { method: "DELETE" });
    await loadData();
  };

  return (
    <AppShell activeProjectId={projectId} onProjectChange={setProjectId}>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Products &amp; Multi-Angle Image Studio
          </h1>
          <p className="text-sm text-slate-500">
            Capture product metadata, pricing/COD details, and multi-angle shots (front, back,
            side, close-up) stored in Cloudflare R2.
          </p>
        </div>

        {banner && (
          <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm text-emerald-800">
            {banner}
          </div>
        )}

        <div className="grid gap-6 lg:grid-cols-3">
          {/* Create Product Form */}
          <form
            onSubmit={createProduct}
            className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-3 h-fit"
          >
            <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
              <PackagePlus className="h-4 w-4 text-emerald-600" /> New Product Intake
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">
                Product Name *
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Gulshan Pure Combed Lawn 3-Piece"
                className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600">SKU</label>
                <input
                  type="text"
                  value={sku}
                  onChange={(e) => setSku(e.target.value)}
                  placeholder="KPS-LWN-01"
                  className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600">
                  Price (PKR)
                </label>
                <input
                  type="number"
                  min={0}
                  value={targetPricePkr}
                  onChange={(e) => setTargetPricePkr(e.target.value)}
                  placeholder="2999"
                  className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">Category *</label>
              <input
                type="text"
                required
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">
                Offer / COD Callout
              </label>
              <input
                type="text"
                value={offerText}
                onChange={(e) => setOfferText(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
              />
            </div>

            <label className="flex items-center gap-2 text-xs font-medium text-slate-700">
              <input
                type="checkbox"
                checked={codAvailable}
                onChange={(e) => setCodAvailable(e.target.checked)}
                className="rounded border-slate-300 text-emerald-600"
              />
              Cash on Delivery (COD) Available
            </label>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">
                Default YouTube Video Title *
              </label>
              <input
                type="text"
                required
                maxLength={100}
                value={youtubeTitle}
                onChange={(e) => setYoutubeTitle(e.target.value)}
                placeholder="Pure Breathable Summer Lawn 3-Piece | Rs. 2,999 Free COD"
                className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">
                YouTube Description *
              </label>
              <textarea
                rows={3}
                required
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Exact PKR price, fabric opacity notes, chest/length chart, and COD link..."
                className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">
                Tags (comma-separated)
              </label>
              <input
                type="text"
                value={tagsText}
                onChange={(e) => setTagsText(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600">
                  Visibility
                </label>
                <select
                  value={defaultVisibility}
                  onChange={(e) => setDefaultVisibility(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                >
                  <option value="PUBLIC">Public</option>
                  <option value="UNLISTED">Unlisted</option>
                  <option value="PRIVATE">Private</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600">
                  Phase 2 Budget Link
                </label>
                <select
                  value={budgetCampaignId}
                  onChange={(e) => setBudgetCampaignId(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-xs"
                >
                  <option value="">None</option>
                  {campaigns.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.campaignName}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">
                Phase 3 Audience Segment
              </label>
              <select
                value={audienceSegmentId}
                onChange={(e) => setAudienceSegmentId(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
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
                Project 1 Reference Video (Optional)
              </label>
              <select
                value={project1VideoId}
                onChange={(e) => setProject1VideoId(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
              >
                <option value="">None (No linked Project 1 records)</option>
                {p1Videos.map((v) => (
                  <option key={v.videoId} value={v.videoId}>
                    [{v.brand}] {v.title.slice(0, 50)}
                  </option>
                ))}
              </select>
            </div>

            <button
              type="submit"
              disabled={creating}
              className="w-full rounded-lg bg-emerald-600 py-2 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
            >
              {creating ? "Creating..." : "Save Product"}
            </button>
          </form>

          {/* Products & Multi-Angle Galleries */}
          <div className="lg:col-span-2 space-y-4">
            {loading ? (
              <div className="rounded-xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
                Loading products...
              </div>
            ) : products.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500">
                No products in this project yet. Add your first product on the left.
              </div>
            ) : (
              products.map((prod) => (
                <div
                  key={prod.id}
                  className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-4"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="text-lg font-bold text-slate-900">{prod.name}</h2>
                        <StatusBadge status={prod.defaultVisibility} />
                        {prod.targetPricePkr != null && (
                          <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700">
                            Rs. {prod.targetPricePkr.toLocaleString()}
                          </span>
                        )}
                      </div>
                      <p className="mt-0.5 text-xs text-slate-500">
                        {prod.category} {prod.sku ? `· SKU: ${prod.sku}` : ""}{" "}
                        {prod.codAvailable ? "· COD Enabled" : ""}
                      </p>
                      <p className="mt-1 text-xs font-medium text-slate-700">
                        YouTube Title: {prod.youtubeTitle}
                      </p>
                    </div>
                    <button
                      onClick={() => deleteProduct(prod.id)}
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                      title="Delete product"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>

                  {/* Multi-Angle Upload Bar */}
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 p-3">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-semibold text-slate-700">Angle:</span>
                      <select
                        value={angleChoice[prod.id] ?? "FRONT"}
                        onChange={(e) =>
                          setAngleChoice((prev) => ({ ...prev, [prod.id]: e.target.value }))
                        }
                        className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium"
                      >
                        {ANGLE_OPTIONS.map((a) => (
                          <option key={a} value={a}>
                            {a}
                          </option>
                        ))}
                      </select>
                    </div>

                    <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800">
                      <ImagePlus className="h-3.5 w-3.5" />
                      {uploadingFor === prod.id ? "Uploading..." : "Upload Angle Image(s)"}
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        multiple
                        className="hidden"
                        onChange={(e) => uploadAngleImage(prod, e.target.files)}
                      />
                    </label>
                  </div>

                  {/* Multi-Angle Image Grid */}
                  {prod.images.length === 0 ? (
                    <p className="text-xs text-slate-400">
                      No angle images uploaded yet. Upload front, back, side, and close-up shots.
                    </p>
                  ) : (
                    <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                      {prod.images.map((img, idx) => (
                        <div
                          key={img.id}
                          className="group relative overflow-hidden rounded-xl border border-slate-200 bg-slate-50"
                        >
                          <img
                            src={`/api/storage/stream?key=${encodeURIComponent(img.storageKey)}`}
                            alt={img.angle}
                            className="h-32 w-full object-cover"
                          />
                          <div className="flex items-center justify-between px-2 py-1.5 text-[11px]">
                            <span className="font-semibold text-slate-700">
                              #{idx + 1} {img.angle}
                            </span>
                            <div className="flex items-center gap-1">
                              <button
                                onClick={() => moveImage(prod, idx, -1)}
                                disabled={idx === 0}
                                className="rounded p-0.5 text-slate-500 hover:bg-slate-200 disabled:opacity-30"
                                title="Move left"
                              >
                                <ArrowLeft className="h-3 w-3" />
                              </button>
                              <button
                                onClick={() => moveImage(prod, idx, 1)}
                                disabled={idx === prod.images.length - 1}
                                className="rounded p-0.5 text-slate-500 hover:bg-slate-200 disabled:opacity-30"
                                title="Move right"
                              >
                                <ArrowRight className="h-3 w-3" />
                              </button>
                              <button
                                onClick={() => deleteImage(prod.id, img.id)}
                                className="rounded p-0.5 text-rose-600 hover:bg-rose-100"
                                title="Delete image"
                              >
                                <Trash2 className="h-3 w-3" />
                              </button>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Strictly Grounded Project 1 Reference */}
                  <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs">
                    <div className="font-semibold text-slate-700 flex items-center gap-1.5">
                      <MessageSquare className="h-3.5 w-3.5 text-emerald-600" /> Project 1
                      Reference Record
                    </div>
                    {prod.project1Video ? (
                      <div className="mt-1 text-slate-600">
                        <span className="font-semibold text-slate-900">
                          [{prod.project1Video.brand}]
                        </span>{" "}
                        {prod.project1Video.title} ·{" "}
                        {prod.project1Video.views.toLocaleString()} views ·{" "}
                        {prod.project1Video._count?.comments ?? 0} linked Project 1 comments
                      </div>
                    ) : (
                      <div className="mt-1 text-slate-400">No linked Project 1 records</div>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </AppShell>
  );
}
