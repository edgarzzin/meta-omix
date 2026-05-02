"use client";

import {
  ActivityIcon,
  CpuIcon,
  DatabaseIcon,
  HardDriveIcon,
  LayoutDashboardIcon,
  ServerIcon,
} from "lucide-react";

import { KpiCard } from "@/components/scientific/kpi-card";
import { StatusDot } from "@/components/scientific/status-dot";
import { Skeleton } from "@/components/ui/skeleton";
import { useDatasetStats, useSystemStatus } from "@/lib/queries";
import { formatNumber } from "@/lib/utils";

export default function OperationsPage() {
  const status = useSystemStatus({ refetchInterval: 5_000 });
  const stats = useDatasetStats();

  const services = status.data
    ? [
        { key: "API", entry: status.data.api, icon: ServerIcon },
        { key: "Database", entry: status.data.database, icon: DatabaseIcon },
        { key: "Redis", entry: status.data.redis, icon: ActivityIcon },
        { key: "MinIO", entry: status.data.minio, icon: HardDriveIcon },
        { key: "Ollama", entry: status.data.ollama, icon: CpuIcon },
      ]
    : [];

  return (
    <div className="space-y-8">
      <header className="space-y-1.5">
        <p className="overline">Operations</p>
        <h1 className="inline-flex items-center gap-2 text-[var(--text-3xl)] font-semibold tracking-[var(--tracking-tight)]">
          <LayoutDashboardIcon className="size-7 text-[var(--fg-tertiary)]" strokeWidth={1.5} />
          Overview
        </h1>
        <p className="max-w-2xl text-[var(--text-md)] text-[var(--fg-secondary)]">
          Live state of every service in the local-first stack. Polled every 5 seconds.
        </p>
      </header>

      <section className="grid grid-cols-1 gap-3 md:grid-cols-3 xl:grid-cols-5">
        {services.length === 0
          ? Array.from({ length: 5 }, (_, i) => <Skeleton key={i} className="h-28 w-full" />)
          : services.map((s) => (
              <ServiceCard
                key={s.key}
                name={s.key}
                healthy={s.entry?.healthy ?? false}
                latency={s.entry?.latency_ms ?? null}
                detail={s.entry?.detail ?? null}
                Icon={s.icon}
              />
            ))}
      </section>

      <section>
        <h2 className="mb-3 text-[var(--text-md)] font-semibold tracking-[var(--tracking-snug)]">
          Index health
        </h2>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          <KpiCard
            label="Datasets"
            value={stats.data ? formatNumber(stats.data.total) : "—"}
            icon={DatabaseIcon}
            loading={stats.isLoading}
          />
          <KpiCard
            label="Scored"
            value={stats.data ? formatNumber(stats.data.scored) : "—"}
            icon={ActivityIcon}
            loading={stats.isLoading}
          />
          <KpiCard
            label="Embedded"
            value={stats.data ? formatNumber(stats.data.embedded) : "—"}
            icon={CpuIcon}
            loading={stats.isLoading}
          />
          <KpiCard
            label="Sources active"
            value={stats.data ? Object.keys(stats.data.by_source).length : "—"}
            icon={ServerIcon}
            unit="of 10"
            loading={stats.isLoading}
          />
        </div>
      </section>

      {status.data?.ollama_models && status.data.ollama_models.length > 0 ? (
        <section>
          <h2 className="mb-3 text-[var(--text-md)] font-semibold tracking-[var(--tracking-snug)]">
            Local models
          </h2>
          <div className="card-shell overflow-hidden p-0">
            <table className="w-full text-[var(--text-sm)]">
              <thead className="bg-[var(--bg-subtle)] text-[var(--fg-tertiary)]">
                <tr>
                  <th className="px-4 py-2 text-left font-medium">Model</th>
                  <th className="px-3 py-2 text-left font-medium">Family</th>
                  <th className="px-3 py-2 text-left font-medium">Size</th>
                  <th className="px-3 py-2 text-left font-medium">Quant</th>
                  <th className="px-3 py-2 text-right font-medium">Last used</th>
                </tr>
              </thead>
              <tbody>
                {status.data.ollama_models.map((m) => (
                  <tr key={m.name} className="border-t border-[var(--border-subtle)]">
                    <td className="accession px-4 py-2">{m.name}</td>
                    <td className="px-3 py-2">{m.family ?? "—"}</td>
                    <td className="num px-3 py-2">{(m.size_bytes / 1024 ** 3).toFixed(1)} GB</td>
                    <td className="px-3 py-2">{m.quantization ?? "—"}</td>
                    <td className="num px-3 py-2 text-right text-[var(--fg-tertiary)]">
                      {m.modified_at ? new Date(m.modified_at).toLocaleString() : "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ) : null}
    </div>
  );
}

function ServiceCard({
  name,
  healthy,
  latency,
  detail,
  Icon,
}: {
  name: string;
  healthy: boolean;
  latency: number | null;
  detail: string | null;
  Icon: typeof ServerIcon;
}) {
  return (
    <div className="card-shell flex flex-col gap-2 p-4">
      <div className="flex items-center justify-between">
        <span className="overline">{name}</span>
        <Icon className="size-4 text-[var(--fg-tertiary)]" strokeWidth={1.75} />
      </div>
      <div className="flex items-center justify-between">
        <span className="inline-flex items-center gap-2 text-[var(--text-sm)] font-medium">
          <StatusDot tone={healthy ? "ok" : "error"} />
          {healthy ? "Operational" : "Down"}
        </span>
        {latency != null ? (
          <span className="num text-[var(--text-xs)] text-[var(--fg-tertiary)]">{latency}ms</span>
        ) : null}
      </div>
      {detail ? (
        <p className="text-[var(--text-xs)] text-[var(--fg-tertiary)]">{detail}</p>
      ) : null}
    </div>
  );
}
