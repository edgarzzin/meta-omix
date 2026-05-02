"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useRef } from "react";

const STORAGE_KEY = "metaomix.scroll";

/**
 * Per-route scroll restoration.
 *
 * Next.js 15 ships with native scroll restoration for browser back/forward,
 * but **resets scroll on internal Link navigation** even when returning to
 * a previously-visited page. This component:
 *
 *  1. Saves the current `(pathname + search)` scroll position to
 *     `sessionStorage` on every navigation.
 *  2. On the *next* render at that key, restores the previous offset.
 *  3. Otherwise scrolls to the top (default Next.js behaviour).
 *
 * Behaviour matches the spec in BACKLOG `FE-POLISH-012`: "voltar para
 * /search mantém scroll position".
 *
 * Wrapped in `<Suspense>` so `useSearchParams()` does not bail every page
 * out of static pre-rendering.
 */
export function ScrollRestoration() {
  return (
    <Suspense fallback={null}>
      <ScrollRestorationInner />
    </Suspense>
  );
}

function ScrollRestorationInner() {
  const pathname = usePathname();
  const search = useSearchParams();
  const key = `${pathname}?${search?.toString() ?? ""}`;
  const previousKeyRef = useRef<string>(key);

  // Persist scroll on every change (including the moment we're about to leave
  // for a new route).
  useEffect(() => {
    const handler = () => {
      try {
        const map = readMap();
        map[previousKeyRef.current] = window.scrollY;
        sessionStorage.setItem(STORAGE_KEY, JSON.stringify(map));
      } catch {
        /* ignore quota errors */
      }
    };
    window.addEventListener("scroll", handler, { passive: true });
    return () => {
      handler();
      window.removeEventListener("scroll", handler);
    };
  }, [key]);

  // Restore on every key change.
  useEffect(() => {
    previousKeyRef.current = key;
    try {
      const map = readMap();
      const target = map[key];
      // `requestAnimationFrame` x2 ensures the new page has painted before we
      // jump — otherwise long lists with virtualisation may not have grown
      // their scroll height yet.
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          window.scrollTo({
            top: typeof target === "number" ? target : 0,
            behavior: "auto",
          });
        });
      });
    } catch {
      window.scrollTo({ top: 0 });
    }
  }, [key]);

  return null;
}

function readMap(): Record<string, number> {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as Record<string, number>) : {};
  } catch {
    return {};
  }
}
