"use client";

import { ChevronRightIcon, KeyboardIcon, SearchIcon } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

import { useCommandPalette } from "@/components/command/command-palette-provider";
import { DensityToggle } from "@/components/layout/density-toggle";
import { ThemeToggle } from "@/components/layout/theme-toggle";
import { Kbd } from "@/components/ui/kbd";
import { useSystemStatus } from "@/lib/queries";
import { cn } from "@/lib/utils";

const SEGMENT_LABELS: Record<string, string> = {
  search: "Search",
  opportunities: "Opportunities",
  sources: "Sources",
  collections: "Collections",
  compare: "Compare",
  reports: "Reports",
  notebooks: "Notebooks",
  pipelines: "Pipelines",
  operations: "Operations",
  settings: "Settings",
  ingestion: "Ingestion",
  ai: "AI providers",
  audit: "Audit log",
  jobs: "Jobs",
  providers: "AI providers",
  models: "Models",
  security: "Security",
  storage: "Storage",
  preferences: "Preferences",
  about: "About",
  "import-export": "Import / Export",
  dataset: "Dataset",
  notebook: "Notebook",
  report: "Report",
  onboard: "Onboarding",
  help: "Help",
};

export function TopBar() {
  const pathname = usePathname();
  const { open } = useCommandPalette();
  const { data: status } = useSystemStatus({ refetchInterval: 8_000 });
  const [showShortcuts, setShowShortcuts] = useState(false);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      const target = e.target as HTMLElement | null;
      if (target?.tagName === "INPUT" || target?.tagName === "TEXTAREA" || target?.isContentEditable) return;
      if (e.key === "?") {
        e.preventDefault();
        setShowShortcuts((v) => !v);
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const trail = buildBreadcrumb(pathname);

  return (
    <>
      <header
        className="sticky top-0 z-[var(--z-sticky)] flex h-[var(--topbar-height)] items-center gap-3 border-b border-[var(--border-subtle)] bg-[var(--bg-default)]/85 px-4 backdrop-blur"
        role="banner"
      >
        <nav aria-label="Breadcrumb" className="hidden min-w-0 items-center text-[var(--text-sm)] text-[var(--fg-tertiary)] md:flex">
          {trail.map((seg, i) => (
            <span key={seg.href ?? `t-${i}`} className="flex min-w-0 items-center">
              {i > 0 ? (
                <ChevronRightIcon
                  className="mx-1 size-3.5 shrink-0 text-[var(--fg-tertiary)]/60"
                  strokeWidth={1.5}
                  aria-hidden
                />
              ) : null}
              {seg.href && i < trail.length - 1 ? (
                <Link
                  href={seg.href}
                  className="truncate hover:text-[var(--fg-primary)]"
                >
                  {seg.label}
                </Link>
              ) : (
                <span
                  className={cn(
                    "truncate",
                    i === trail.length - 1 && "text-[var(--fg-primary)] font-medium",
                  )}
                >
                  {seg.label}
                </span>
              )}
            </span>
          ))}
        </nav>

        <div className="flex flex-1 items-center justify-end gap-2">
          <button
            type="button"
            onClick={open}
            aria-label="Open command palette"
            className="flex h-8 min-w-[200px] max-w-[420px] flex-1 items-center gap-2 rounded-[var(--radius-md)] border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-2.5 text-[var(--text-sm)] text-[var(--fg-tertiary)] outline-none transition-colors hover:border-[var(--border-default)] hover:text-[var(--fg-secondary)] focus-visible:ring-2 focus-visible:ring-[var(--border-focus)] motion-reduce:transition-none"
          >
            <SearchIcon className="size-4" strokeWidth={1.75} aria-hidden />
            <span className="truncate text-left">Search datasets, papers, commands…</span>
            <span className="ml-auto inline-flex items-center gap-1">
              <Kbd>⌘</Kbd>
              <Kbd>K</Kbd>
            </span>
          </button>

          <SystemStatusDot status={status} />
          <DensityToggle />
          <ThemeToggle />
          <button
            type="button"
            aria-label="Show keyboard shortcuts"
            onClick={() => setShowShortcuts(true)}
            className="grid size-8 place-items-center rounded-[var(--radius-sm)] text-[var(--fg-tertiary)] transition-colors hover:bg-[var(--bg-subtle)] hover:text-[var(--fg-primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--border-focus)]"
          >
            <KeyboardIcon className="size-4" strokeWidth={1.75} />
          </button>
        </div>
      </header>

      <KeyboardShortcutsModal open={showShortcuts} onClose={() => setShowShortcuts(false)} />
    </>
  );
}

interface BreadCrumb {
  label: string;
  href?: string;
}

// These segments only exist as `/[id]` dynamic routes — the top-level
// path is not a valid Next.js page, so the breadcrumb must NOT hyperlink
// them (otherwise prefetch hits 404).
const NON_LINKABLE_PARENTS = new Set(["dataset", "notebook", "report"]);

function buildBreadcrumb(pathname: string): BreadCrumb[] {
  if (!pathname || pathname === "/") return [{ label: "Home" }];
  const parts = pathname.split("/").filter(Boolean);
  const trail: BreadCrumb[] = [{ label: "Home", href: "/" }];
  let acc = "";
  for (let i = 0; i < parts.length; i += 1) {
    const segment = parts[i] ?? "";
    acc += `/${segment}`;
    const isId = /^[0-9a-f-]{8,}$/.test(segment) || /^\d+$/.test(segment);
    const label = isId
      ? `${segment.slice(0, 8)}…`
      : SEGMENT_LABELS[segment] ?? segment.replace(/-/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
    const isLast = i === parts.length - 1;
    const skipLink = NON_LINKABLE_PARENTS.has(segment);
    trail.push({ label, href: isLast || skipLink ? undefined : acc });
  }
  return trail;
}

function SystemStatusDot({ status }: { status: { api?: { healthy?: boolean }; database?: { healthy?: boolean }; redis?: { healthy?: boolean }; minio?: { healthy?: boolean }; ollama?: { healthy?: boolean } } | undefined }) {
  if (!status) {
    return (
      <span
        title="Checking…"
        className="grid size-8 place-items-center"
        aria-label="System status: checking"
      >
        <span className="size-2 rounded-full bg-[var(--fg-disabled)] animate-pulse" />
      </span>
    );
  }
  const services = [
    status.api?.healthy,
    status.database?.healthy,
    status.redis?.healthy,
    status.minio?.healthy,
  ];
  const allHealthy = services.every((s) => s === true);
  const someUnhealthy = services.some((s) => s === false);
  const color = allHealthy ? "bg-[var(--green-500)]" : someUnhealthy ? "bg-[var(--red-500)]" : "bg-[var(--amber-500)]";
  const label = allHealthy ? "All systems operational" : someUnhealthy ? "Service degraded" : "Partial status";
  return (
    <Link
      href="/operations"
      title={label}
      aria-label={`System status: ${label}. Open Operations.`}
      className="grid size-8 place-items-center rounded-[var(--radius-sm)] hover:bg-[var(--bg-subtle)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--border-focus)]"
    >
      <span className="relative flex size-2">
        <span className={cn("absolute inset-0 rounded-full opacity-75 motion-safe:animate-ping", color)} />
        <span className={cn("relative size-2 rounded-full", color)} />
      </span>
    </Link>
  );
}

const SHORTCUTS: { combo: string[]; label: string }[] = [
  { combo: ["⌘", "K"], label: "Open command palette" },
  { combo: ["⌘", ","], label: "Open settings" },
  { combo: ["⌘", "1"], label: "Go to Home" },
  { combo: ["⌘", "B"], label: "Go to Collections" },
  { combo: ["⌘", "O"], label: "Go to Opportunities" },
  { combo: ["⌘", "R"], label: "Go to Reports" },
  { combo: ["⌘", "N"], label: "Go to Notebooks" },
  { combo: ["/"], label: "Focus search" },
  { combo: ["g"], label: "Toggle grid / table" },
  { combo: ["f"], label: "Toggle filters" },
  { combo: ["j"], label: "Next result" },
  { combo: ["k"], label: "Previous result" },
  { combo: ["?"], label: "Show this help" },
  { combo: ["Esc"], label: "Close overlay" },
];

function KeyboardShortcutsModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  useEffect(() => {
    if (!open) return;
    const handler = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Keyboard shortcuts"
      className="fixed inset-0 z-[var(--z-modal)] grid place-items-center bg-black/50 px-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-[var(--radius-xl)] border border-[var(--border-default)] bg-[var(--bg-elevated)] p-5 shadow-[var(--shadow-overlay)]"
        onClick={(e) => e.stopPropagation()}
      >
        <h2 className="mb-3 text-[var(--text-md)] font-semibold tracking-[var(--tracking-snug)]">
          Keyboard shortcuts
        </h2>
        <ul className="space-y-1.5">
          {SHORTCUTS.map((s) => (
            <li
              key={s.label}
              className="flex items-center justify-between text-[var(--text-sm)]"
            >
              <span className="text-[var(--fg-secondary)]">{s.label}</span>
              <span className="inline-flex items-center gap-1">
                {s.combo.map((c) => (
                  <Kbd key={c}>{c}</Kbd>
                ))}
              </span>
            </li>
          ))}
        </ul>
        <div className="mt-4 text-right">
          <button
            type="button"
            onClick={onClose}
            className="rounded-[var(--radius-sm)] px-3 py-1.5 text-[var(--text-sm)] text-[var(--fg-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--fg-primary)]"
          >
            Close (Esc)
          </button>
        </div>
      </div>
    </div>
  );
}
