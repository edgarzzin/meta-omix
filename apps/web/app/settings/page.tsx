"use client";

import {
  ActivityIcon,
  BookOpenIcon,
  CpuIcon,
  DownloadIcon,
  KeyRoundIcon,
  LayersIcon,
  ServerCogIcon,
  ShieldCheckIcon,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";

import { useDatasetStats, useProviders } from "@/lib/queries";

interface CardEntry {
  href: string;
  title: string;
  description: string;
  icon: LucideIcon;
  status?: string | null;
}

export default function SettingsHub() {
  const providers = useProviders();
  const stats = useDatasetStats();

  const configured = providers.data
    ? providers.data.providers.filter((p) => p.configured && !p.is_local).length
    : null;
  const totalProviders = providers.data ? providers.data.providers.length : null;

  const cards: CardEntry[] = [
    {
      href: "/settings/providers",
      title: "AI providers",
      description: "Manage Anthropic, OpenAI, Mistral, Gemini, Bedrock, Azure, Cohere & more.",
      icon: KeyRoundIcon,
      status: providers.isLoading
        ? "…"
        : `${configured ?? 0} configured · ${totalProviders ?? 0} known`,
    },
    {
      href: "/settings/models",
      title: "Models",
      description: "Pick which provider+model handles each task (summarize, embed, report).",
      icon: CpuIcon,
    },
    {
      href: "/settings/security",
      title: "Security",
      description: "Master password rotation, audit log, BYOK encryption.",
      icon: ShieldCheckIcon,
    },
    {
      href: "/settings/storage",
      title: "Storage",
      description: "MinIO local default. Switch to AWS S3 / R2 / B2 / Azure / GCS.",
      icon: ServerCogIcon,
    },
    {
      href: "/settings/preferences",
      title: "Preferences",
      description: "Theme, density, locale, motion override.",
      icon: LayersIcon,
    },
    {
      href: "/settings/import-export",
      title: "Import / Export",
      description: "Portable JSON config (no secrets).",
      icon: DownloadIcon,
    },
    {
      href: "/settings/about",
      title: "About",
      description: "Version, build hash, license, links.",
      icon: BookOpenIcon,
    },
  ];

  return (
    <div className="space-y-6">
      <header className="space-y-2">
        <p className="overline">Settings</p>
        <h1 className="text-[var(--text-3xl)] font-semibold tracking-[var(--tracking-tight)]">Overview</h1>
        <p className="max-w-2xl text-[var(--text-md)] text-[var(--fg-secondary)]">
          All keys are encrypted with AES-GCM 256 using a master key from your OS keychain or a master password (Argon2id). Nothing leaves your machine.
        </p>
      </header>

      <section className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
        {cards.map((c) => {
          const Icon = c.icon;
          return (
            <Link
              key={c.href}
              href={c.href}
              className="card-shell group flex flex-col gap-2 p-5 transition-colors hover:border-[var(--accent-default)]/40"
            >
              <div className="flex items-center justify-between">
                <Icon className="size-5 text-[var(--accent-default)]" strokeWidth={1.5} />
                {c.status ? (
                  <span className="text-[var(--text-xs)] text-[var(--fg-tertiary)]">{c.status}</span>
                ) : null}
              </div>
              <h2 className="text-[var(--text-md)] font-semibold tracking-[var(--tracking-snug)]">
                {c.title}
              </h2>
              <p className="text-[var(--text-sm)] text-[var(--fg-secondary)]">{c.description}</p>
            </Link>
          );
        })}
      </section>

      {stats.data ? (
        <div className="card-shell flex items-center gap-3 p-4 text-[var(--text-sm)] text-[var(--fg-secondary)]">
          <ActivityIcon className="size-4 text-[var(--fg-tertiary)]" strokeWidth={1.75} />
          <span>
            Index has <span className="num font-medium text-[var(--fg-primary)]">{stats.data.total}</span> datasets,
            of which <span className="num">{stats.data.scored}</span> scored and{" "}
            <span className="num">{stats.data.embedded}</span> embedded.
          </span>
        </div>
      ) : null}
    </div>
  );
}
