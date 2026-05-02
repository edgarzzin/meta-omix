"use client";

import { CpuIcon, KeyRoundIcon } from "lucide-react";
import Link from "next/link";

import { KpiCard } from "@/components/scientific/kpi-card";
import { ProviderChip } from "@/components/scientific/provider-chip";
import { StatusDot } from "@/components/scientific/status-dot";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useAiMetrics, useProviders } from "@/lib/queries";

export default function AiOperationsPage() {
  const providers = useProviders();
  // FE-GAP-051 — real Prometheus-derived metrics, refetch every 30s.
  const metrics = useAiMetrics();

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-baseline justify-between gap-3">
        <div className="space-y-1.5">
          <p className="overline">Operations</p>
          <h1 className="inline-flex items-center gap-2 text-[var(--text-3xl)] font-semibold tracking-[var(--tracking-tight)]">
            <CpuIcon className="size-7 text-[var(--fg-tertiary)]" strokeWidth={1.5} />
            AI providers
          </h1>
          <p className="max-w-2xl text-[var(--text-md)] text-[var(--fg-secondary)]">
            BYOK provider catalog. Local models always available; cloud providers opt-in via the keychain.
          </p>
        </div>
        <Button asChild variant="outline" size="sm" iconLeft={<KeyRoundIcon className="size-3.5" />}>
          <Link href="/settings/providers">Manage keys</Link>
        </Button>
      </header>

      <section className="grid grid-cols-2 gap-3 md:grid-cols-5">
        <KpiCard
          label="Calls (24h)"
          value={metrics.data ? metrics.data.chat_calls_24h.toLocaleString() : "—"}
          icon={CpuIcon}
          loading={metrics.isLoading}
        />
        <KpiCard
          label="Success rate"
          value={
            metrics.data?.chat_success_rate != null
              ? `${(metrics.data.chat_success_rate * 100).toFixed(1)}%`
              : "—"
          }
          icon={CpuIcon}
          loading={metrics.isLoading}
        />
        <KpiCard
          label="P95 latency"
          value={
            metrics.data?.chat_latency_p95_ms != null
              ? `${Math.round(metrics.data.chat_latency_p95_ms)} ms`
              : "—"
          }
          icon={CpuIcon}
          loading={metrics.isLoading}
        />
        <KpiCard
          label="Fallback rate"
          value={
            metrics.data?.fallback_rate != null
              ? `${(metrics.data.fallback_rate * 100).toFixed(1)}%`
              : "—"
          }
          icon={CpuIcon}
          loading={metrics.isLoading}
        />
        <KpiCard
          label="Cache hit rate"
          value={
            metrics.data?.embedding_cache_hit_rate != null
              ? `${(metrics.data.embedding_cache_hit_rate * 100).toFixed(1)}%`
              : "—"
          }
          icon={CpuIcon}
          loading={metrics.isLoading}
        />
      </section>

      {providers.isLoading ? (
        <Skeleton className="h-72 w-full" />
      ) : providers.data ? (
        <div className="card-shell overflow-hidden p-0">
          <table className="w-full text-[var(--text-sm)]">
            <thead className="bg-[var(--bg-subtle)] text-[var(--fg-tertiary)]">
              <tr>
                <th className="px-4 py-2 text-left font-medium">Provider</th>
                <th className="px-3 py-2 text-left font-medium">Domain</th>
                <th className="px-3 py-2 text-left font-medium">Status</th>
                <th className="px-3 py-2 text-left font-medium">Tasks</th>
                <th className="px-3 py-2 text-right font-medium">Actions</th>
              </tr>
            </thead>
            <tbody>
              {providers.data.providers.map((p) => (
                <tr key={`${p.domain}-${p.name}`} className="border-t border-[var(--border-subtle)] hover:bg-[var(--bg-subtle)]/50">
                  <td className="px-4 py-2.5 font-medium">{p.name}</td>
                  <td className="accession px-3 py-2.5 text-[var(--text-xs)] text-[var(--fg-secondary)]">
                    {p.domain}
                  </td>
                  <td className="px-3 py-2.5">
                    <span className="inline-flex items-center gap-2">
                      <StatusDot tone={p.configured ? "ok" : p.is_local ? "ok" : "off"} pulse={false} />
                      <span className="text-[var(--text-xs)] text-[var(--fg-secondary)]">
                        {p.is_local ? "Local" : p.configured ? "Configured" : "Not configured"}
                      </span>
                    </span>
                  </td>
                  <td className="px-3 py-2.5">
                    <div className="flex flex-wrap gap-1">
                      {p.supported_tasks.map((t) => (
                        <Badge key={t} variant="neutral">{t}</Badge>
                      ))}
                    </div>
                  </td>
                  <td className="px-3 py-2.5 text-right">
                    {p.docs_url ? (
                      <Button asChild size="sm" variant="ghost">
                        <a href={p.docs_url} target="_blank" rel="noopener noreferrer">Docs</a>
                      </Button>
                    ) : null}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}

      <section>
        <h2 className="mb-3 text-[var(--text-md)] font-semibold">Active assignments</h2>
        <div className="card-shell p-4">
          <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
            {(providers.data?.assignments ?? []).map((a) => (
              <div
                key={`${a.task}-${a.provider}`}
                className="flex items-center justify-between rounded-[var(--radius-md)] border border-[var(--border-subtle)] bg-[var(--bg-default)] p-3"
              >
                <div>
                  <p className="overline">{a.task}</p>
                  <p className="text-[var(--text-sm)] font-medium">
                    <ProviderChip provider={a.provider} />
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
