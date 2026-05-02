"use client";

import { useQuery } from "@tanstack/react-query";
import { ArrowLeftIcon, DownloadIcon, ExternalLinkIcon } from "lucide-react";
import { useTheme } from "next-themes";
import dynamic from "next/dynamic";
import Link from "next/link";
import { use } from "react";

import { MarkdownContent } from "@/components/scientific/markdown-content";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { ErrorState } from "@/components/ui/error-state";
import { Skeleton } from "@/components/ui/skeleton";
import { ApiError, apiClient } from "@/lib/api-client";

// FE-GAP-043 — Monaco loaded dynamically so it never enters the entry chunk.
const MonacoEditor = dynamic(
  () => import("@monaco-editor/react").then((m) => m.default),
  {
    ssr: false,
    loading: () => <Skeleton className="h-32 w-full" />,
  },
);

interface NotebookListItem {
  id: string;
  dataset_id: string;
  title: string;
  kind: string;
  cell_count: number;
  preview_cell_source: string | null;
  storage_key: string;
  created_at: string;
}

interface IpynbCell {
  cell_type: "markdown" | "code" | "raw";
  source: string | string[];
  outputs?: Array<Record<string, unknown>>;
}

interface IpynbDoc {
  cells: IpynbCell[];
  metadata: { metaomix?: { dataset_id?: string; kind?: string; parameters?: unknown } };
}

interface PageProps {
  params: Promise<{ id: string }>;
}

export default function NotebookPage({ params }: PageProps) {
  const { id } = use(params);

  // Need the listing record to know dataset_id, title, kind. Search list endpoint.
  const list = useQuery<{ items: NotebookListItem[] }>({
    queryKey: ["notebooks", "any", id],
    queryFn: () => apiClient.get(`/notebooks?page_size=100`),
    staleTime: 5 * 60_000,
  });
  const meta = list.data?.items.find((n) => n.id === id);

  const ipynb = useQuery<IpynbDoc>({
    queryKey: ["notebook-content", id],
    queryFn: async () => {
      const url = `${typeof window !== "undefined" ? "" : "http://localhost:8000"}/api/v1/notebooks/${id}/download`;
      const r = await fetch(url, { credentials: "same-origin" });
      if (!r.ok) throw new Error(`Failed to load notebook: ${r.status}`);
      return r.json();
    },
    staleTime: 5 * 60_000,
  });

  if (list.isLoading || ipynb.isLoading) return <Skeleton className="h-96 w-full" />;
  if (ipynb.error) {
    return (
      <ErrorState
        title="Couldn't load notebook"
        description={(ipynb.error as Error).message}
        onRetry={() => ipynb.refetch()}
      />
    );
  }
  if (!ipynb.data) return null;

  return (
    <div className="space-y-6">
      <div>
        <Button asChild variant="ghost" size="sm" iconLeft={<ArrowLeftIcon className="size-3.5" />}>
          <Link href="/notebooks">Back to notebooks</Link>
        </Button>
      </div>

      <header className="space-y-2">
        <div className="flex flex-wrap items-center gap-2 text-[var(--text-xs)] text-[var(--fg-tertiary)]">
          {meta?.kind ? <Badge variant="accent">{meta.kind}</Badge> : null}
          <span className="num">{ipynb.data.cells.length} cells</span>
          {meta?.created_at ? (
            <>
              <span>·</span>
              <span className="num">{new Date(meta.created_at).toLocaleString()}</span>
            </>
          ) : null}
        </div>
        <h1 className="text-[var(--text-2xl)] font-semibold tracking-[var(--tracking-tight)]">
          {meta?.title ?? "Notebook"}
        </h1>
        <div className="flex flex-wrap gap-2">
          <Button asChild variant="outline" size="sm" iconLeft={<DownloadIcon className="size-3.5" />}>
            <a href={`/api/v1/notebooks/${id}/download`} target="_blank" rel="noopener noreferrer">
              Download .ipynb
            </a>
          </Button>
          {meta?.dataset_id ? (
            <Button asChild variant="ghost" size="sm" iconRight={<ExternalLinkIcon className="size-3.5" />}>
              <Link href={`/dataset/${meta.dataset_id}`}>Open dataset</Link>
            </Button>
          ) : null}
        </div>
      </header>

      <div className="space-y-3">
        {ipynb.data.cells.length === 0 ? (
          <EmptyState title="Empty notebook" description="No cells in this notebook." />
        ) : (
          ipynb.data.cells.map((cell, i) => <CellRenderer key={i} cell={cell} index={i} />)
        )}
      </div>
    </div>
  );
}

function CellRenderer({ cell, index }: { cell: IpynbCell; index: number }) {
  const source = Array.isArray(cell.source) ? cell.source.join("") : cell.source;
  if (cell.cell_type === "markdown") {
    return (
      <article className="card-shell px-5 py-4">
        <CellMeta type="markdown" index={index} />
        <MarkdownContent source={source} />
      </article>
    );
  }
  if (cell.cell_type === "code") {
    return (
      <article className="card-shell overflow-hidden">
        <CellMeta type="code" index={index} />
        <CodeCellEditor source={source} />
        {cell.outputs && cell.outputs.length > 0 ? (
          <div className="border-t border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-3 text-[var(--text-xs)]">
            <div className="overline mb-2">Output</div>
            {cell.outputs.map((o, oi) => (
              <OutputRenderer key={oi} output={o} />
            ))}
          </div>
        ) : null}
      </article>
    );
  }
  return null;
}

function CodeCellEditor({ source }: { source: string }) {
  const { resolvedTheme } = useTheme();
  // FE-GAP-043 — Monaco read-only with Python syntax highlight; height auto-sized
  // by line count up to 28 lines, then scrolls.
  const lines = source.split("\n");
  const height = Math.min(28, Math.max(2, lines.length)) * 19 + 16;
  return (
    <div className="bg-[var(--bg-sunken)]">
      <MonacoEditor
        value={source}
        defaultLanguage="python"
        theme={resolvedTheme === "dark" ? "vs-dark" : "vs"}
        height={height}
        loading={<Skeleton className="h-24 w-full" />}
        options={{
          readOnly: true,
          fontSize: 12,
          fontFamily: "var(--font-mono)",
          minimap: { enabled: false },
          scrollBeyondLastLine: false,
          renderLineHighlight: "none",
          contextmenu: false,
          lineNumbers: "on",
          padding: { top: 8, bottom: 8 },
          automaticLayout: true,
          wordWrap: "on",
          domReadOnly: true,
        }}
      />
    </div>
  );
}

function CellMeta({ type, index }: { type: string; index: number }) {
  return (
    <div className="mb-2 flex items-center gap-2 text-[var(--text-2xs)] text-[var(--fg-tertiary)]">
      <span className="font-mono">[{index + 1}]</span>
      <Badge variant="neutral">{type}</Badge>
    </div>
  );
}

function OutputRenderer({ output }: { output: Record<string, unknown> }) {
  if (output.text) {
    const text = Array.isArray(output.text) ? output.text.join("") : String(output.text);
    return <pre className="whitespace-pre-wrap font-mono">{text}</pre>;
  }
  if (output.data) {
    const data = output.data as Record<string, unknown>;
    if (typeof data["image/png"] === "string") {
      return (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={`data:image/png;base64,${data["image/png"]}`}
          alt="Notebook output"
          className="block max-w-full"
        />
      );
    }
    if (typeof data["text/html"] === "string") {
      return <div dangerouslySetInnerHTML={{ __html: data["text/html"] as string }} />;
    }
    if (typeof data["text/plain"] === "string") {
      return <pre className="whitespace-pre-wrap font-mono">{data["text/plain"] as string}</pre>;
    }
  }
  return null;
}
