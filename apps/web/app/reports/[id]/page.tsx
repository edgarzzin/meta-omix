"use client";

import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, DownloadIcon, PrinterIcon } from "lucide-react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { use, useMemo, useState } from "react";
import ReactMarkdown from "react-markdown";
import rehypeKatex from "rehype-katex";
import remarkGfm from "remark-gfm";
import remarkMath from "remark-math";

import { ProvenanceBadge } from "@/components/scientific/provenance-badge";
import { Button } from "@/components/ui/button";
import { ErrorState } from "@/components/ui/error-state";
import { Skeleton } from "@/components/ui/skeleton";
import { apiClient, ApiError } from "@/lib/api-client";
import type { ReportRead } from "@/lib/api-types";

// react-pdf is a heavy bundle. Defer with `ssr: false` so it lands in the
// client bundle only when the user clicks "Export PDF".
const ReportPdfDownload = dynamic(
  () => import("./report-pdf-download").then((m) => m.ReportPdfDownload),
  { ssr: false, loading: () => <Skeleton className="h-9 w-32" /> },
);

interface PageProps {
  params: Promise<{ id: string }>;
}

export default function ReportDetailPage({ params }: PageProps) {
  const { id } = use(params);
  const report = useQuery<ReportRead>({
    queryKey: ["report", id],
    queryFn: () => apiClient.get<ReportRead>(`/reports/${id}`),
  });

  const headings = useMemo(() => {
    if (!report.data) return [] as { id: string; level: number; text: string }[];
    return extractHeadings(report.data.body_markdown);
  }, [report.data]);

  const [activeId, setActiveId] = useState<string | null>(null);

  if (report.isLoading) {
    return (
      <div className="space-y-3">
        <Skeleton className="h-9 w-1/2" />
        <Skeleton className="h-72 w-full" />
      </div>
    );
  }
  if (report.error) {
    return (
      <ErrorState
        title="Couldn't load report"
        description={(report.error as ApiError).message}
        onRetry={() => report.refetch()}
      />
    );
  }
  if (!report.data) return null;

  return (
    <div className="space-y-6">
      <div className="print:hidden">
        <Button asChild variant="ghost" size="sm" iconLeft={<ArrowLeft className="size-3.5" />}>
          <Link href="/reports">Back to reports</Link>
        </Button>
      </div>

      <header className="space-y-2 print:space-y-1">
        <h1 className="text-[var(--text-3xl)] font-semibold tracking-[var(--tracking-tight)]">
          {report.data.title}
        </h1>
        <ProvenanceBadge
          provider={report.data.provenance.provider}
          model={report.data.provenance.model}
          generatedAt={report.data.provenance.generated_at}
          fallbackUsed={report.data.provenance.fallback_used}
          fallbackReason={report.data.provenance.fallback_reason}
          promptHash={report.data.provenance.prompt_hash}
          responseHash={report.data.provenance.response_hash}
          seed={report.data.provenance.seed}
        />
        <div className="flex flex-wrap gap-2 print:hidden">
          <Button
            variant="outline"
            size="sm"
            iconLeft={<PrinterIcon className="size-3.5" />}
            onClick={() => window.print()}
          >
            Print
          </Button>
          <ReportPdfDownload report={report.data} />
        </div>
      </header>

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-[200px_minmax(0,1fr)]">
        <aside className="hidden lg:block print:hidden">
          <nav
            aria-label="Table of contents"
            className="sticky top-24 max-h-[calc(100vh-7rem)] overflow-auto"
          >
            <h2 className="mb-2 text-[var(--text-2xs)] font-semibold uppercase tracking-[var(--tracking-wide)] text-[var(--fg-subtle)]">
              On this page
            </h2>
            <ul className="space-y-1 text-[var(--text-xs)]">
              {headings.map((h) => (
                <li
                  key={h.id}
                  style={{ paddingLeft: `${(h.level - 1) * 12}px` }}
                >
                  <a
                    href={`#${h.id}`}
                    className={
                      activeId === h.id
                        ? "block text-[var(--accent-default)]"
                        : "block text-[var(--fg-muted)] hover:text-[var(--fg-default)]"
                    }
                    onClick={() => setActiveId(h.id)}
                  >
                    {h.text}
                  </a>
                </li>
              ))}
            </ul>
          </nav>
        </aside>

        <article className="reading">
          <ReactMarkdown
            remarkPlugins={[remarkGfm, remarkMath]}
            rehypePlugins={[rehypeKatex]}
            components={{
              h1: (props) => <Heading level={1} {...props} />,
              h2: (props) => <Heading level={2} {...props} />,
              h3: (props) => <Heading level={3} {...props} />,
            }}
          >
            {report.data.body_markdown}
          </ReactMarkdown>
        </article>
      </div>
    </div>
  );
}

function Heading({
  level,
  children,
}: {
  level: 1 | 2 | 3;
  children?: React.ReactNode;
}) {
  const id = slugify(typeof children === "string" ? children : "");
  if (level === 1) return <h1 id={id}>{children}</h1>;
  if (level === 2) return <h2 id={id}>{children}</h2>;
  return <h3 id={id}>{children}</h3>;
}

function extractHeadings(markdown: string): { id: string; level: number; text: string }[] {
  const lines = markdown.split(/\r?\n/);
  const out: { id: string; level: number; text: string }[] = [];
  for (const line of lines) {
    const match = /^(#{1,3})\s+(.+?)\s*$/.exec(line);
    if (!match || !match[1] || !match[2]) continue;
    const level = match[1].length;
    const text = match[2];
    out.push({ level, text, id: slugify(text) });
  }
  return out;
}

function slugify(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, "")
    .trim()
    .replace(/\s+/g, "-");
}
