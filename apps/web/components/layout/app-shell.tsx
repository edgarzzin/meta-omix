import type { ReactNode } from "react";

import { GlobalProgressBar } from "@/components/layout/global-progress-bar";
import { RouteTransition } from "@/components/layout/route-transition";
import { Sidebar } from "@/components/layout/sidebar";
import { TopBar } from "@/components/layout/topbar";
import { MasterPasswordGate } from "@/components/scientific/master-password-modal";

export function AppShell({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-screen bg-[var(--bg-canvas)] text-[var(--fg-primary)]">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-2 focus:top-2 focus:z-[var(--z-tooltip)] focus:rounded-[var(--radius-sm)] focus:bg-[var(--accent-default)] focus:px-3 focus:py-1.5 focus:text-[var(--fg-on-accent)]"
      >
        Skip to main content
      </a>
      <MasterPasswordGate />
      <GlobalProgressBar />
      <Sidebar />
      <div className="flex min-h-screen min-w-0 flex-1 flex-col">
        <TopBar />
        <main id="main-content" className="flex-1">
          <div className="mx-auto w-full max-w-[var(--content-max)] px-6 py-8 md:px-8 md:py-10">
            <RouteTransition>{children}</RouteTransition>
          </div>
        </main>
      </div>
    </div>
  );
}
