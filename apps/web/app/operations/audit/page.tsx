"use client";

import { useQuery } from "@tanstack/react-query";
import { DownloadIcon, ShieldCheckIcon } from "lucide-react";
import { useMemo, useState } from "react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { apiClient } from "@/lib/api-client";

interface AuditEntry {
  id: string;
  event: string;
  actor: string | null;
  target_type: string | null;
  target_id: string | null;
  payload: Record<string, unknown>;
  success: boolean;
  message: string | null;
  created_at: string;
}

const PRESETS: { label: string; value: string }[] = [
  { label: "All", value: "" },
  { label: "Secrets", value: "secret." },
  { label: "Ingestion", value: "source_" },
  { label: "AI", value: "ai." },
];

export default function AuditPage() {
  const [filter, setFilter] = useState("");
  const audit = useQuery<AuditEntry[]>({
    queryKey: ["audit", filter] as const,
    queryFn: () => {
      const qs = new URLSearchParams({ limit: "500" });
      if (filter) qs.set("event_prefix", filter);
      return apiClient.get(`/settings/audit?${qs.toString()}`);
    },
    staleTime: 15_000,
    refetchInterval: 30_000,
  });

  const csv = useMemo(() => {
    if (!audit.data) return "";
    const header = ["timestamp", "event", "actor", "target_type", "target_id", "success", "message"];
    const lines = [header.join(",")];
    for (const e of audit.data) {
      lines.push(
        [
          e.created_at,
          e.event,
          e.actor ?? "",
          e.target_type ?? "",
          e.target_id ?? "",
          String(e.success),
          (e.message ?? "").replace(/"/g, '""'),
        ]
          .map((v) => (/[",\n]/.test(v) ? `"${v}"` : v))
          .join(","),
      );
    }
    return lines.join("\n");
  }, [audit.data]);

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-baseline justify-between gap-3">
        <div className="space-y-1.5">
          <p className="overline">Operations</p>
          <h1 className="inline-flex items-center gap-2 text-[var(--text-3xl)] font-semibold tracking-[var(--tracking-tight)]">
            <ShieldCheckIcon className="size-7 text-[var(--fg-tertiary)]" strokeWidth={1.5} />
            Audit log
          </h1>
          <p className="max-w-2xl text-[var(--text-md)] text-[var(--fg-secondary)]">
            Every secret event, ingestion failure and AI provider call recorded server-side.
          </p>
        </div>
        <Button
          variant="outline"
          size="sm"
          iconLeft={<DownloadIcon className="size-3.5" />}
          onClick={() => {
            const blob = new Blob([csv], { type: "text/csv" });
            const url = URL.createObjectURL(blob);
            const a = document.createElement("a");
            a.href = url;
            a.download = `metaomix-audit-${Date.now()}.csv`;
            a.click();
            URL.revokeObjectURL(url);
          }}
          disabled={!audit.data || audit.data.length === 0}
        >
          Export CSV
        </Button>
      </header>

      <div className="flex flex-wrap items-center gap-2">
        {PRESETS.map((p) => (
          <button
            key={p.value}
            type="button"
            onClick={() => setFilter(p.value)}
            className={
              "rounded-[var(--radius-full)] border px-3 py-1 text-[var(--text-xs)] transition-colors " +
              (filter === p.value
                ? "border-[var(--accent-default)] bg-[var(--accent-soft-bg)] text-[var(--accent-soft-fg)]"
                : "border-[var(--border-subtle)] text-[var(--fg-tertiary)] hover:text-[var(--fg-primary)]")
            }
          >
            {p.label}
          </button>
        ))}
        <input
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
          placeholder="Custom event_prefix…"
          className="ml-auto h-8 w-56 rounded-[var(--radius-sm)] border border-[var(--border-subtle)] bg-[var(--bg-default)] px-2.5 text-[var(--text-xs)] outline-none placeholder:text-[var(--fg-tertiary)] focus:border-[var(--border-focus)]"
        />
      </div>

      {audit.isLoading ? (
        <Skeleton className="h-72 w-full" />
      ) : audit.data && audit.data.length > 0 ? (
        <div className="card-shell overflow-hidden p-0">
          <table className="w-full text-[var(--text-sm)]">
            <thead className="sticky top-0 bg-[var(--bg-subtle)] text-[var(--fg-tertiary)]">
              <tr>
                <th className="w-44 px-3 py-2 text-left font-medium">Timestamp</th>
                <th className="px-3 py-2 text-left font-medium">Event</th>
                <th className="px-3 py-2 text-left font-medium">Target</th>
                <th className="px-3 py-2 text-left font-medium">Status</th>
                <th className="px-3 py-2 text-left font-medium">Message</th>
              </tr>
            </thead>
            <tbody>
              {audit.data.map((e) => (
                <tr key={e.id} className="border-t border-[var(--border-subtle)] hover:bg-[var(--bg-subtle)]/50">
                  <td className="num px-3 py-2 text-[var(--text-xs)] text-[var(--fg-tertiary)]">
                    {new Date(e.created_at).toLocaleString()}
                  </td>
                  <td className="accession px-3 py-2 text-[var(--fg-primary)]">{e.event}</td>
                  <td className="px-3 py-2">
                    {e.target_type ? (
                      <span className="text-[var(--text-xs)] text-[var(--fg-secondary)]">
                        {e.target_type} <span className="accession text-[var(--fg-tertiary)]">{e.target_id?.slice(0, 8)}…</span>
                      </span>
                    ) : (
                      <span className="text-[var(--fg-tertiary)]">—</span>
                    )}
                  </td>
                  <td className="px-3 py-2">
                    <Badge variant={e.success ? "neutral" : "neutral"}>
                      {e.success ? "ok" : "fail"}
                    </Badge>
                  </td>
                  <td className="px-3 py-2 text-[var(--text-xs)] text-[var(--fg-secondary)]">
                    {e.message ?? <span className="text-[var(--fg-tertiary)]">—</span>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="card-shell px-6 py-12 text-center text-[var(--text-sm)] text-[var(--fg-tertiary)]">
          No events match the current filter.
        </div>
      )}
    </div>
  );
}
