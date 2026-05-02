"use client";

import {
  BookOpenIcon,
  CpuIcon,
  DownloadIcon,
  KeyRoundIcon,
  LayersIcon,
  ServerCogIcon,
  SettingsIcon,
  ShieldCheckIcon,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

interface NavItem { href: string; label: string; icon: LucideIcon; description?: string }

const ITEMS: NavItem[] = [
  { href: "/settings", label: "Overview", icon: SettingsIcon },
  { href: "/settings/providers", label: "AI providers", icon: KeyRoundIcon, description: "BYOK keychain" },
  { href: "/settings/models", label: "Models", icon: CpuIcon, description: "Local + assignments" },
  { href: "/settings/security", label: "Security", icon: ShieldCheckIcon, description: "Master password" },
  { href: "/settings/storage", label: "Storage", icon: ServerCogIcon, description: "Object backend" },
  { href: "/settings/preferences", label: "Preferences", icon: LayersIcon, description: "Theme, density" },
  { href: "/settings/import-export", label: "Import / Export", icon: DownloadIcon, description: "Portable config" },
  { href: "/settings/about", label: "About", icon: BookOpenIcon, description: "Build, license" },
];

export default function SettingsLayout({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  return (
    <div className="grid grid-cols-1 gap-8 md:grid-cols-[220px_minmax(0,1fr)]">
      <nav
        aria-label="Settings sections"
        className="md:sticky md:top-[calc(var(--topbar-height)+24px)] md:self-start"
      >
        <ul className="flex flex-row flex-wrap gap-1 md:flex-col">
          {ITEMS.map((item) => {
            const active =
              pathname === item.href ||
              (item.href !== "/settings" && pathname.startsWith(`${item.href}/`));
            const Icon = item.icon;
            return (
              <li key={item.href}>
                <Link
                  href={item.href}
                  className={cn(
                    "flex h-9 items-center gap-2 rounded-[var(--radius-sm)] px-3 text-[var(--text-sm)] transition-colors",
                    active
                      ? "bg-[var(--accent-soft-bg)] font-medium text-[var(--accent-soft-fg)]"
                      : "text-[var(--fg-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--fg-primary)]",
                  )}
                  aria-current={active ? "page" : undefined}
                >
                  <Icon className="size-4 shrink-0" strokeWidth={1.75} />
                  <span>{item.label}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
      <div className="min-w-0">{children}</div>
    </div>
  );
}
