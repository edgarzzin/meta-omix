"use client";

import { useEffect } from "react";

/**
 * Error boundary for the route segments.
 *
 * Kept intentionally free of <Button asChild>, <Link>, or any Radix Slot-based
 * component because composing forwardRef chains during error-boundary
 * reconciliation in Next.js 15 + React 19 caused infinite ref composition
 * (React error #185, "Maximum update depth exceeded"). The Slot's composeRefs
 * util (`@radix-ui/react-compose-refs`) maps over refs recursively; when an
 * inner ref returns another composed ref the recursion is unbounded.
 *
 * Plain HTML <button> + <a href> sidesteps the entire forwardRef chain.
 */
export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("[METAOMIX] page render failed", error);
  }, [error]);

  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center gap-4 px-6 py-12 text-center">
      <div
        className="size-10 rounded-full"
        style={{ backgroundColor: "var(--score-low)", opacity: 0.18 }}
        aria-hidden="true"
      />
      <div className="flex max-w-xl flex-col gap-1">
        <h1 className="text-[var(--text-2xl)] font-semibold tracking-[var(--tracking-tight)]">
          Unexpected error
        </h1>
        <p className="text-[var(--text-sm)] text-[var(--fg-muted)]">
          The page failed to render. You can retry, or go back to home.
        </p>
      </div>
      <div className="flex flex-wrap items-center justify-center gap-2">
        <button
          type="button"
          onClick={reset}
          className="inline-flex h-9 items-center justify-center whitespace-nowrap rounded-[var(--radius-md)] bg-[var(--accent-default)] px-4 text-[var(--text-sm)] font-medium text-[var(--fg-on-accent)] transition-colors hover:bg-[var(--accent-hover)] active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-default)]"
        >
          Retry
        </button>
        <a
          href="/"
          className="inline-flex h-9 items-center justify-center whitespace-nowrap rounded-[var(--radius-md)] border border-[var(--border-default)] bg-transparent px-4 text-[var(--text-sm)] font-medium text-[var(--fg-default)] transition-colors hover:bg-[var(--bg-subtle)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-default)]"
        >
          Home
        </a>
      </div>
      {error.message ? (
        <details className="mt-2 max-w-xl text-left text-[var(--text-xs)] text-[var(--fg-subtle)]">
          <summary className="cursor-pointer">Technical details</summary>
          <pre className="mt-2 max-h-64 overflow-auto whitespace-pre-wrap break-words rounded-[var(--radius-sm)] bg-[var(--bg-subtle)] p-3 font-mono">
            {error.message}
            {error.digest ? `\n\nDigest: ${error.digest}` : ""}
          </pre>
        </details>
      ) : null}
    </div>
  );
}
