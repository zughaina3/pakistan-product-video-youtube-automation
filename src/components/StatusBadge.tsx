import React from "react";

const STATUS_STYLES: Record<string, string> = {
  SCHEDULED: "bg-indigo-50 text-indigo-700 border-indigo-200",
  PENDING: "bg-amber-50 text-amber-700 border-amber-200",
  PROCESSING: "bg-sky-50 text-sky-700 border-sky-200",
  PUBLISHED: "bg-emerald-50 text-emerald-700 border-emerald-200",
  FAILED: "bg-rose-50 text-rose-700 border-rose-200",
  CANCELLED: "bg-slate-100 text-slate-600 border-slate-200",
  CONNECTED: "bg-emerald-50 text-emerald-700 border-emerald-200",
  EXPIRING: "bg-amber-50 text-amber-700 border-amber-200",
  EXPIRED: "bg-rose-50 text-rose-700 border-rose-200",
  REVOKED: "bg-rose-50 text-rose-700 border-rose-200",
  DISCONNECTED: "bg-slate-100 text-slate-600 border-slate-200",
  PUBLIC: "bg-emerald-50 text-emerald-700 border-emerald-200",
  UNLISTED: "bg-amber-50 text-amber-700 border-amber-200",
  PRIVATE: "bg-slate-100 text-slate-700 border-slate-200",
};

export function StatusBadge({ status }: { status: string }) {
  const cls = STATUS_STYLES[status] ?? "bg-slate-100 text-slate-700 border-slate-200";
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-medium ${cls}`}
    >
      <span className="h-1.5 w-1.5 rounded-full bg-current" />
      {status}
    </span>
  );
}
