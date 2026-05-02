"use client";

import { useIsFetching, useIsMutating } from "@tanstack/react-query";
import { usePathname, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";

/**
 * Linear-style indeterminate top bar that lights up while React Query is
 * fetching/mutating, or while the route key changes (acts as proxy for
 * Next.js navigation). Two-second hold so micro-fetches still register.
 */
export function GlobalProgressBar() {
  return (
    <Suspense fallback={null}>
      <Inner />
    </Suspense>
  );
}

function Inner() {
  const fetchingCount = useIsFetching();
  const mutatingCount = useIsMutating();
  const pathname = usePathname();
  const search = useSearchParams();
  const key = `${pathname}?${search?.toString() ?? ""}`;

  const [routeChanging, setRouteChanging] = useState(false);
  useEffect(() => {
    setRouteChanging(true);
    const t = window.setTimeout(() => setRouteChanging(false), 320);
    return () => window.clearTimeout(t);
  }, [key]);

  const active = fetchingCount > 0 || mutatingCount > 0 || routeChanging;

  return (
    <div
      aria-hidden
      className="pointer-events-none fixed inset-x-0 top-0 z-[var(--z-tooltip)] h-0.5"
    >
      <div
        className={
          "h-full bg-[var(--accent-default)] transition-opacity duration-200 motion-reduce:transition-none " +
          (active ? "opacity-100" : "opacity-0")
        }
        style={{
          backgroundImage:
            "linear-gradient(90deg, transparent 0%, var(--accent-default) 30%, var(--accent-default) 70%, transparent 100%)",
          backgroundSize: "200% 100%",
          animation: active ? "metaomix-progress 1.4s linear infinite" : undefined,
        }}
      />
      <style jsx>{`
        @keyframes metaomix-progress {
          0% { background-position: -100% 0; }
          100% { background-position: 100% 0; }
        }
      `}</style>
    </div>
  );
}
