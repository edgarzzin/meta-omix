"use client";

import { CheckIcon, ChevronRightIcon, CopyIcon, SearchIcon } from "lucide-react";
import { Fragment, useMemo, useState } from "react";

import { cn } from "@/lib/utils";

interface NodeProps {
  data: unknown;
  name: string | null;
  depth: number;
  expandedAll: boolean;
  query: string;
}

export interface JsonViewerProps {
  data: unknown;
  className?: string;
  initiallyExpanded?: boolean;
  ariaLabel?: string;
}

export function JsonViewer({
  data,
  className,
  initiallyExpanded = false,
  ariaLabel = "JSON viewer",
}: JsonViewerProps) {
  const [query, setQuery] = useState("");
  const [copied, setCopied] = useState(false);

  const stringified = useMemo(() => JSON.stringify(data, null, 2), [data]);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(stringified);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1400);
    } catch {
      /* ignore */
    }
  };

  return (
    <div
      role="region"
      aria-label={ariaLabel}
      className={cn(
        "card-shell overflow-hidden",
        className,
      )}
    >
      <div className="flex items-center gap-2 border-b border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-3 py-2">
        <SearchIcon className="size-3.5 text-[var(--fg-tertiary)]" strokeWidth={1.75} />
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Filter keys / values…"
          className="flex-1 bg-transparent text-[var(--text-xs)] text-[var(--fg-primary)] outline-none placeholder:text-[var(--fg-tertiary)]"
          aria-label="Filter JSON by key or value"
        />
        <button
          type="button"
          onClick={copy}
          className="inline-flex items-center gap-1 rounded-[var(--radius-sm)] px-2 py-1 text-[var(--text-2xs)] text-[var(--fg-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--fg-primary)]"
          aria-label="Copy raw JSON"
        >
          {copied ? <CheckIcon className="size-3" /> : <CopyIcon className="size-3" />}
          {copied ? "Copied" : "Copy"}
        </button>
      </div>
      <div className="max-h-[480px] overflow-auto px-3 py-2 font-mono text-[var(--text-xs)] leading-relaxed">
        <Node data={data} name={null} depth={0} expandedAll={initiallyExpanded} query={query.trim().toLowerCase()} />
      </div>
    </div>
  );
}

function Node({ data, name, depth, expandedAll, query }: NodeProps) {
  const [open, setOpen] = useState(expandedAll || depth < 1);

  const isObject = typeof data === "object" && data !== null && !Array.isArray(data);
  const isArray = Array.isArray(data);
  const matchesQuery = useMemo(() => matches(data, name, query), [data, name, query]);
  if (query && !matchesQuery) return null;

  if (!isObject && !isArray) {
    return (
      <div style={{ paddingLeft: depth * 12 }} className="flex">
        {name !== null ? (
          <span className="text-[var(--accent-default)]">&quot;{name}&quot;</span>
        ) : null}
        {name !== null ? <span className="text-[var(--fg-tertiary)]">: </span> : null}
        <ValueNode value={data} />
      </div>
    );
  }

  const entries: [string, unknown][] = isArray
    ? (data as unknown[]).map((v, i) => [String(i), v])
    : Object.entries(data as Record<string, unknown>);
  const open_brace = isArray ? "[" : "{";
  const close_brace = isArray ? "]" : "}";

  return (
    <div style={{ paddingLeft: depth * 12 }}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="inline-flex items-center gap-1 hover:text-[var(--fg-primary)]"
      >
        <ChevronRightIcon
          className={cn(
            "size-3 text-[var(--fg-tertiary)] transition-transform",
            open && "rotate-90",
          )}
          strokeWidth={2}
        />
        {name !== null ? (
          <>
            <span className="text-[var(--accent-default)]">&quot;{name}&quot;</span>
            <span className="text-[var(--fg-tertiary)]">: </span>
          </>
        ) : null}
        <span className="text-[var(--fg-tertiary)]">{open_brace}</span>
        {!open ? (
          <span className="text-[var(--fg-tertiary)]">
            {entries.length} {isArray ? "items" : "keys"}{close_brace}
          </span>
        ) : null}
      </button>
      {open ? (
        <>
          {entries.map(([k, v]) => (
            <Fragment key={k}>
              <Node data={v} name={isArray ? null : k} depth={depth + 1} expandedAll={expandedAll} query={query} />
            </Fragment>
          ))}
          <div style={{ paddingLeft: depth * 12 }} className="text-[var(--fg-tertiary)]">
            {close_brace}
          </div>
        </>
      ) : null}
    </div>
  );
}

function ValueNode({ value }: { value: unknown }) {
  if (value === null) return <span className="text-[var(--fg-tertiary)]">null</span>;
  if (typeof value === "string")
    return <span className="text-[var(--green-500)]">&quot;{value}&quot;</span>;
  if (typeof value === "number" || typeof value === "bigint")
    return <span className="text-[var(--amber-500)] num">{String(value)}</span>;
  if (typeof value === "boolean")
    return <span className="text-[var(--accent-default)]">{String(value)}</span>;
  return <span>{String(value)}</span>;
}

function matches(data: unknown, name: string | null, q: string): boolean {
  if (!q) return true;
  if (name && name.toLowerCase().includes(q)) return true;
  if (data === null) return false;
  if (typeof data !== "object") return String(data).toLowerCase().includes(q);
  const obj = data as Record<string, unknown>;
  return Object.entries(obj).some(([k, v]) => matches(v, k, q));
}
