"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  CalendarClock,
  FolderKanban,
  LayoutDashboard,
  LogOut,
  Menu,
  Package,
  Sparkles,
  Video,
  X,
  Youtube,
  Cloud,
} from "lucide-react";

export interface ShellUser {
  id: string;
  email: string;
  name: string;
  companyName?: string | null;
  timezone: string;
}

export interface ShellProject {
  id: string;
  name: string;
  brandName?: string | null;
  defaultTz: string;
}

interface AppShellProps {
  children: React.ReactNode;
  activeProjectId?: string;
  onProjectChange?: (projectId: string) => void;
}

const NAV_ITEMS = [
  { href: "/", label: "Dashboard", icon: LayoutDashboard },
  { href: "/projects", label: "Projects", icon: FolderKanban },
  { href: "/products", label: "Products & Angles", icon: Package },
  { href: "/videos", label: "Video Library (R2)", icon: Video },
  { href: "/scheduler", label: "Scheduler", icon: CalendarClock },
  { href: "/youtube", label: "YouTube Channels", icon: Youtube },
  { href: "/intelligence", label: "Phases 1-3 Insights", icon: Sparkles },
];

export function AppShell({ children, activeProjectId, onProjectChange }: AppShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [user, setUser] = useState<ShellUser | null>(null);
  const [storageDriver, setStorageDriver] = useState<"r2" | "local">("r2");
  const [projects, setProjects] = useState<ShellProject[]>([]);
  const [selectedProjectId, setSelectedProjectId] = useState<string>("");
  const [loadingAuth, setLoadingAuth] = useState(true);
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    let active = true;
    async function bootstrap() {
      try {
        const meRes = await fetch("/api/auth/me", { cache: "no-store" });
        if (!meRes.ok) {
          if (active) router.replace("/login");
          return;
        }
        const meData = await meRes.json();
        if (!active) return;
        setUser(meData.user);
        setStorageDriver(meData.capabilities?.storageDriver ?? "r2");

        const projRes = await fetch("/api/projects", { cache: "no-store" });
        if (projRes.ok) {
          const projData = await projRes.json();
          const list: ShellProject[] = projData.projects ?? [];
          if (!active) return;
          setProjects(list);

          const stored =
            typeof window !== "undefined"
              ? window.localStorage.getItem("p4_active_project_id")
              : null;
          const initial =
            activeProjectId ||
            (stored && list.some((p) => p.id === stored) ? stored : list[0]?.id ?? "");
          setSelectedProjectId(initial);
          if (initial && onProjectChange) onProjectChange(initial);
        }
      } finally {
        if (active) setLoadingAuth(false);
      }
    }
    bootstrap();
    return () => {
      active = false;
    };
  }, [router]);

  const handleSelectProject = (id: string) => {
    setSelectedProjectId(id);
    if (typeof window !== "undefined") {
      window.localStorage.setItem("p4_active_project_id", id);
    }
    if (onProjectChange) {
      onProjectChange(id);
    }
  };

  const handleLogout = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    router.replace("/login");
  };

  if (loadingAuth) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50">
        <div className="flex flex-col items-center gap-3">
          <div className="h-8 w-8 animate-spin rounded-full border-2 border-emerald-600 border-t-transparent" />
          <p className="text-sm text-slate-500">Loading workspace...</p>
        </div>
      </div>
    );
  }

  if (!user) return null;

  return (
    <div className="flex min-h-screen bg-slate-50">
      {/* Desktop Sidebar */}
      <aside className="hidden w-64 flex-shrink-0 flex-col border-r border-slate-200 bg-white lg:flex">
        <div className="flex h-16 items-center gap-2.5 border-b border-slate-200 px-5">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-600 text-white shadow-sm">
            <Youtube className="h-5 w-5" />
          </div>
          <div>
            <div className="text-sm font-bold tracking-tight text-slate-900">Bazarix Studio</div>
            <div className="text-[11px] font-medium text-emerald-700">Phase 4 Automation</div>
          </div>
        </div>

        <nav className="flex-1 space-y-1 p-3">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                  active
                    ? "bg-emerald-50 text-emerald-800"
                    : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                }`}
              >
                <Icon className={`h-4 w-4 ${active ? "text-emerald-600" : "text-slate-400"}`} />
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="border-t border-slate-200 p-4 space-y-3">
          <div className="flex items-center justify-between rounded-lg bg-slate-50 px-3 py-2 text-xs">
            <span className="flex items-center gap-1.5 text-slate-600">
              <Cloud className="h-3.5 w-3.5 text-emerald-600" />
              Storage
            </span>
            <span className="font-semibold text-slate-800">
              {storageDriver === "r2" ? "Cloudflare R2" : "Local Dev"}
            </span>
          </div>

          <div className="flex items-center justify-between">
            <div className="min-w-0">
              <div className="truncate text-sm font-medium text-slate-900">{user.name}</div>
              <div className="truncate text-xs text-slate-500">{user.email}</div>
            </div>
            <button
              onClick={handleLogout}
              title="Sign out"
              className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-rose-600"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="fixed inset-0 bg-slate-900/40" onClick={() => setMobileOpen(false)} />
          <div className="relative flex w-64 flex-col bg-white p-4 shadow-xl">
            <div className="mb-4 flex items-center justify-between">
              <span className="font-bold text-slate-900">Bazarix Studio</span>
              <button onClick={() => setMobileOpen(false)} className="p-1 text-slate-500">
                <X className="h-5 w-5" />
              </button>
            </div>
            <nav className="space-y-1">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = pathname === item.href;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setMobileOpen(false)}
                    className={`flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium ${
                      active ? "bg-emerald-50 text-emerald-800" : "text-slate-600"
                    }`}
                  >
                    <Icon className="h-4 w-4" />
                    {item.label}
                  </Link>
                );
              })}
            </nav>
            <button
              onClick={handleLogout}
              className="mt-auto flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-rose-600 hover:bg-rose-50"
            >
              <LogOut className="h-4 w-4" /> Sign out
            </button>
          </div>
        </div>
      )}

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-slate-200 bg-white/90 px-4 backdrop-blur sm:px-6">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setMobileOpen(true)}
              className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-100 lg:hidden"
              aria-label="Open menu"
            >
              <Menu className="h-5 w-5" />
            </button>

            <div className="flex items-center gap-2">
              <span className="text-xs font-medium uppercase tracking-wider text-slate-400">
                Project:
              </span>
              <select
                value={selectedProjectId}
                onChange={(e) => handleSelectProject(e.target.value)}
                aria-label="Active Project"
                className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-sm font-medium text-slate-800 focus:border-emerald-500 focus:outline-none"
              >
                {projects.length === 0 && <option value="">No projects yet</option>}
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                    {p.brandName ? ` (${p.brandName})` : ""}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <span className="hidden rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-600 sm:inline-flex">
              TZ: {user.timezone}
            </span>
            <Link
              href="/scheduler"
              className="rounded-lg bg-emerald-600 px-3.5 py-1.5 text-xs font-semibold text-white shadow-sm hover:bg-emerald-700"
            >
              + Schedule Video
            </Link>
          </div>
        </header>

        <main className="mx-auto w-full max-w-7xl flex-1 p-4 sm:p-6">{children}</main>
      </div>
    </div>
  );
}
