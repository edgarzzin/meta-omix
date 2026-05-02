"use client";

import {
  ActivityIcon,
  BookmarkIcon,
  BookOpenIcon,
  CompassIcon,
  CpuIcon,
  DatabaseIcon,
  FileTextIcon,
  GitCompareIcon,
  HomeIcon,
  KeyRoundIcon,
  LayoutDashboardIcon,
  LayersIcon,
  NotebookIcon,
  PanelLeftCloseIcon,
  PanelLeftOpenIcon,
  PlayIcon,
  RadarIcon,
  RouteIcon,
  SearchIcon,
  ServerCogIcon,
  SettingsIcon,
  ShieldCheckIcon,
  SparklesIcon,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

import { Kbd } from "@/components/ui/kbd";
import { useDatasetStats } from "@/lib/queries";
import { cn, formatNumber } from "@/lib/utils";

interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
  shortcut?: string;
  badge?: string;
}

interface NavGroup {
  label: string;
  items: NavItem[];
}

const NAV: NavGroup[] = [
  {
    label: "Discover",
    items: [
      { href: "/", label: "Home", icon: HomeIcon, shortcut: "1" },
      { href: "/search", label: "Search", icon: SearchIcon, shortcut: "K" },
      { href: "/opportunities", label: "Opportunities", icon: SparklesIcon, shortcut: "O" },
      { href: "/sources", label: "Sources", icon: RadarIcon },
    ],
  },
  {
    label: "Dataset Workspace",
    items: [
      { href: "/collections", label: "Collections", icon: BookmarkIcon, shortcut: "B" },
      { href: "/compare", label: "Compare", icon: GitCompareIcon },
    ],
  },
  {
    label: "Analysis",
    items: [
      { href: "/reports", label: "Reports", icon: FileTextIcon, shortcut: "R" },
      { href: "/notebooks", label: "Notebooks", icon: NotebookIcon, shortcut: "N" },
      { href: "/pipelines", label: "Pipelines", icon: RouteIcon },
    ],
  },
  {
    label: "Operations",
    items: [
      { href: "/operations", label: "Overview", icon: LayoutDashboardIcon },
      { href: "/operations/ingestion", label: "Ingestion", icon: DatabaseIcon },
      { href: "/operations/ai", label: "AI providers", icon: CpuIcon },
      { href: "/operations/audit", label: "Audit log", icon: ShieldCheckIcon },
      { href: "/operations/jobs", label: "Jobs", icon: ActivityIcon },
    ],
  },
];

const SETTINGS_ITEMS: NavItem[] = [
  { href: "/settings/providers", label: "AI providers", icon: KeyRoundIcon },
  { href: "/settings/models", label: "Models", icon: CpuIcon },
  { href: "/settings/security", label: "Security", icon: ShieldCheckIcon },
  { href: "/settings/storage", label: "Storage", icon: ServerCogIcon },
  { href: "/settings/preferences", label: "Preferences", icon: LayersIcon },
  { href: "/settings/import-export", label: "Import / Export", icon: PlayIcon },
  { href: "/settings/about", label: "About", icon: BookOpenIcon },
];

const COLLAPSE_KEY = "metaomix.sidebar.collapsed";

export function Sidebar() {
  const pathname = usePathname();
  const { data: stats } = useDatasetStats();
  const [collapsed, setCollapsed] = useState(false);

  useEffect(() => {
    setCollapsed(localStorage.getItem(COLLAPSE_KEY) === "1");
  }, []);

  const toggle = () => {
    const next = !collapsed;
    setCollapsed(next);
    localStorage.setItem(COLLAPSE_KEY, next ? "1" : "0");
    document.documentElement.setAttribute("data-sidebar", next ? "collapsed" : "expanded");
  };

  return (
    <aside
      data-collapsed={collapsed || undefined}
      style={{ width: collapsed ? "var(--sidebar-collapsed)" : "var(--sidebar-width)" }}
      className="group/sidebar relative flex h-screen shrink-0 flex-col border-r border-[var(--border-subtle)] bg-[var(--bg-default)] transition-[width] duration-[var(--motion-base)] ease-[var(--ease-standard)] motion-reduce:transition-none"
      aria-label="Primary navigation"
    >
      <div className="flex h-[var(--topbar-height)] items-center justify-between gap-2 border-b border-[var(--border-subtle)] px-3">
        <Link
          href="/"
          className="flex min-w-0 items-center gap-2 text-[var(--text-md)] font-semibold tracking-[var(--tracking-tight)]"
          aria-label="METAOMIX home"
        >
          <span className="grid size-7 place-items-center rounded-[var(--radius-sm)] bg-[var(--accent-default)]/10 text-[var(--accent-default)]">
            <CompassIcon className="size-4" strokeWidth={2.25} />
          </span>
          {!collapsed ? <span className="truncate">METAOMIX</span> : null}
        </Link>
        <button
          type="button"
          onClick={toggle}
          aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          className="grid size-7 shrink-0 place-items-center rounded-[var(--radius-sm)] text-[var(--fg-tertiary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--fg-primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--border-focus)]"
        >
          {collapsed ? (
            <PanelLeftOpenIcon className="size-4" strokeWidth={1.75} />
          ) : (
            <PanelLeftCloseIcon className="size-4" strokeWidth={1.75} />
          )}
        </button>
      </div>

      <nav
        className="flex-1 overflow-y-auto overflow-x-hidden px-2 py-3"
        style={{ scrollbarGutter: "stable" }}
      >
        {NAV.map((group) => (
          <NavSection
            key={group.label}
            group={group}
            pathname={pathname}
            collapsed={collapsed}
          />
        ))}

        <div className="my-3 border-t border-[var(--border-subtle)]" />

        <NavSection
          group={{ label: "Settings", items: SETTINGS_ITEMS }}
          pathname={pathname}
          collapsed={collapsed}
        />
      </nav>

      <div className="border-t border-[var(--border-subtle)] p-2">
        {stats && !collapsed ? (
          <div className="rounded-[var(--radius-md)] border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-3">
            <div className="mb-1.5 text-[var(--text-2xs)] font-semibold uppercase tracking-[var(--tracking-caps)] text-[var(--fg-tertiary)]">
              Index
            </div>
            <StatRow label="Datasets" value={formatNumber(stats.total)} />
            <StatRow label="Scored" value={formatNumber(stats.scored)} />
            <StatRow label="Embedded" value={formatNumber(stats.embedded)} />
          </div>
        ) : null}

        <Link
          href="/settings"
          className={cn(
            "mt-2 flex h-9 items-center gap-2 rounded-[var(--radius-sm)] px-3 text-[var(--text-sm)] text-[var(--fg-secondary)] transition-colors hover:bg-[var(--bg-subtle)] hover:text-[var(--fg-primary)] motion-reduce:transition-none",
            pathname === "/settings" && "bg-[var(--bg-subtle)] text-[var(--fg-primary)]",
          )}
          title="Settings"
        >
          <SettingsIcon className="size-4 shrink-0" strokeWidth={1.75} />
          {!collapsed ? (
            <>
              <span>Settings</span>
              <span className="ml-auto inline-flex items-center gap-1">
                <Kbd>⌘</Kbd>,
              </span>
            </>
          ) : null}
        </Link>
      </div>
    </aside>
  );
}

function NavSection({
  group,
  pathname,
  collapsed,
}: {
  group: NavGroup;
  pathname: string;
  collapsed: boolean;
}) {
  return (
    <div className="mb-4 flex flex-col gap-0.5">
      {!collapsed ? (
        <h3 className="px-3 pb-1.5 pt-1 text-[var(--text-2xs)] font-semibold uppercase tracking-[var(--tracking-caps)] text-[var(--fg-tertiary)]">
          {group.label}
        </h3>
      ) : (
        <div className="mx-3 mb-1 mt-1 h-px bg-[var(--border-subtle)]" />
      )}
      {group.items.map((item) => (
        <NavLink
          key={item.href}
          item={item}
          active={
            item.href === "/"
              ? pathname === "/"
              : pathname === item.href || pathname.startsWith(`${item.href}/`)
          }
          collapsed={collapsed}
        />
      ))}
    </div>
  );
}

function NavLink({
  item,
  active,
  collapsed,
}: {
  item: NavItem;
  active: boolean;
  collapsed: boolean;
}) {
  const Icon = item.icon;
  return (
    <Link
      href={item.href}
      title={collapsed ? item.label : undefined}
      aria-current={active ? "page" : undefined}
      className={cn(
        "relative flex h-8 items-center gap-2.5 rounded-[var(--radius-sm)] px-3 text-[var(--text-sm)] outline-none transition-colors duration-[var(--motion-fast)] ease-[var(--ease-standard)] focus-visible:ring-2 focus-visible:ring-[var(--border-focus)] motion-reduce:transition-none",
        active
          ? "bg-[var(--accent-soft-bg)] text-[var(--accent-soft-fg)] font-medium"
          : "text-[var(--fg-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--fg-primary)]",
        collapsed && "justify-center",
      )}
    >
      {active ? (
        <span
          aria-hidden
          className="absolute left-0 top-1/2 h-4 w-0.5 -translate-y-1/2 rounded-full bg-[var(--accent-default)]"
        />
      ) : null}
      <Icon className="size-4 shrink-0" strokeWidth={1.75} />
      {!collapsed ? (
        <>
          <span className="truncate">{item.label}</span>
          {item.shortcut ? (
            <span className="ml-auto inline-flex items-center gap-1 opacity-0 group-hover/sidebar:opacity-100 transition-opacity">
              <Kbd>⌘</Kbd>
              {item.shortcut}
            </span>
          ) : null}
          {item.badge ? (
            <span className="ml-auto rounded-[var(--radius-full)] bg-[var(--bg-muted)] px-1.5 py-0.5 text-[10px] font-mono text-[var(--fg-tertiary)] tabular-nums">
              {item.badge}
            </span>
          ) : null}
        </>
      ) : null}
    </Link>
  );
}

function StatRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-baseline justify-between gap-2 py-0.5 text-[var(--text-xs)]">
      <span className="text-[var(--fg-tertiary)]">{label}</span>
      <span className="font-mono tabular-nums text-[var(--fg-primary)]">{value}</span>
    </div>
  );
}
