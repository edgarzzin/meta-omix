"use client";

import { useQuery } from "@tanstack/react-query";
import {
  type ColumnDef,
  flexRender,
  getCoreRowModel,
  getSortedRowModel,
  type SortingState,
  useReactTable,
} from "@tanstack/react-table";
import { ArrowDownIcon, ArrowUpIcon, FileTextIcon } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";

import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { ErrorState } from "@/components/ui/error-state";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { apiClient, ApiError } from "@/lib/api-client";
import type { ReportListItem } from "@/lib/api-types";

export default function ReportsPage() {
  const reports = useQuery<{
    items: ReportListItem[];
    meta: { total: number; total_pages: number };
  }>({
    queryKey: ["reports"],
    queryFn: () =>
      apiClient.get<{
        items: ReportListItem[];
        meta: { total: number; total_pages: number };
      }>("/reports?page_size=100"),
  });

  const [providerFilter, setProviderFilter] = useState("");
  const [sorting, setSorting] = useState<SortingState>([
    { id: "created_at", desc: true },
  ]);

  const data = useMemo(() => {
    if (!reports.data) return [];
    if (!providerFilter.trim()) return reports.data.items;
    const needle = providerFilter.toLowerCase();
    return reports.data.items.filter(
      (r) => r.provider.toLowerCase().includes(needle) || r.model.toLowerCase().includes(needle),
    );
  }, [reports.data, providerFilter]);

  const columns = useMemo<ColumnDef<ReportListItem>[]>(
    () => [
      {
        accessorKey: "title",
        header: "Title",
        cell: ({ row }) => (
          <Link
            href={`/reports/${row.original.id}`}
            className="font-medium text-[var(--accent-default)] hover:underline"
          >
            {row.original.title}
          </Link>
        ),
      },
      {
        accessorKey: "provider",
        header: "Provider",
        cell: ({ row }) => (
          <Badge variant="ai">
            {row.original.provider} · {row.original.model}
          </Badge>
        ),
      },
      {
        accessorKey: "summary",
        header: "Excerpt",
        cell: ({ row }) => (
          <span className="line-clamp-1 text-[var(--text-xs)] text-[var(--fg-muted)]">
            {row.original.summary ?? "—"}
          </span>
        ),
      },
      {
        accessorKey: "created_at",
        header: "Generated",
        cell: ({ row }) => (
          <span className="font-mono text-[var(--text-xs)]">
            {new Date(row.original.created_at).toLocaleString()}
          </span>
        ),
      },
    ],
    [],
  );

  const table = useReactTable({
    data,
    columns,
    state: { sorting },
    onSortingChange: setSorting,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
  });

  return (
    <div className="space-y-6">
      <header className="space-y-1">
        <h1 className="text-[var(--text-2xl)] font-semibold tracking-[var(--tracking-tight)]">
          Reports
        </h1>
        <p className="text-[var(--text-sm)] text-[var(--fg-muted)]">
          AI-generated reports describing each dataset, with full provenance.
        </p>
      </header>

      <div className="flex flex-wrap items-center gap-2">
        <Input
          value={providerFilter}
          onChange={(e) => setProviderFilter(e.target.value)}
          placeholder="Filter by provider or model"
          className="max-w-xs"
          aria-label="Filter reports"
        />
        {reports.data ? (
          <span className="text-[var(--text-xs)] text-[var(--fg-muted)]">
            {data.length} of {reports.data.meta.total} reports
          </span>
        ) : null}
      </div>

      {reports.isLoading ? (
        <div className="space-y-2">
          {Array.from({ length: 6 }, (_, i) => (
            <Skeleton key={i} className="h-10 w-full" />
          ))}
        </div>
      ) : reports.error ? (
        <ErrorState
          title="Couldn't load reports"
          description={(reports.error as ApiError).message}
          onRetry={() => reports.refetch()}
        />
      ) : data.length === 0 ? (
        <EmptyState
          illustration={<FileTextIcon className="size-10" />}
          title="No reports yet"
          description="Open any dataset and click 'Generate report' to draft your first one."
        />
      ) : (
        <div className="overflow-hidden rounded-[var(--radius-md)] border border-[var(--border-subtle)]">
          <table className="w-full text-[var(--text-sm)]">
            <thead className="bg-[var(--bg-subtle)] text-[var(--fg-muted)]">
              {table.getHeaderGroups().map((hg) => (
                <tr key={hg.id}>
                  {hg.headers.map((h) => (
                    <th
                      key={h.id}
                      scope="col"
                      className="cursor-pointer select-none px-3 py-2 text-left"
                      onClick={h.column.getToggleSortingHandler()}
                    >
                      <span className="inline-flex items-center gap-1">
                        {flexRender(h.column.columnDef.header, h.getContext())}
                        {h.column.getIsSorted() === "asc" ? (
                          <ArrowUpIcon className="size-3" aria-hidden />
                        ) : h.column.getIsSorted() === "desc" ? (
                          <ArrowDownIcon className="size-3" aria-hidden />
                        ) : null}
                      </span>
                    </th>
                  ))}
                </tr>
              ))}
            </thead>
            <tbody>
              {table.getRowModel().rows.map((row) => (
                <tr key={row.id} className="border-t border-[var(--border-subtle)]">
                  {row.getVisibleCells().map((cell) => (
                    <td key={cell.id} className="px-3 py-2 align-top">
                      {flexRender(cell.column.columnDef.cell, cell.getContext())}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
