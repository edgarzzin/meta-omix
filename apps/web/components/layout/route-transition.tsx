"use client";

import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

/**
 * Lightweight CSS-based route transition.
 *
 * Originally used Framer Motion's <AnimatePresence> with mode="wait", but that
 * pattern interacts poorly with Next.js 15's nested error boundaries and
 * React 19's hydration model: an error inside a route segment caused
 * AnimatePresence to recursively re-mount the error boundary, producing
 * React error #185 ("Maximum update depth exceeded").
 *
 * The CSS animation in styles/globals.css (`.route-transition`) preserves the
 * same intent — 220ms cross-fade with subtle vertical motion — without any
 * state machine, no JS-driven exit, and automatic `prefers-reduced-motion`
 * support via the @media query.
 */
export function RouteTransition({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  return (
    <div key={pathname} className="route-transition h-full">
      {children}
    </div>
  );
}
