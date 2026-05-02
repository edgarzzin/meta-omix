import { CompassIcon } from "lucide-react";

import { ModelPicker } from "@/components/scientific/model-picker";
import { IngestionWizard } from "@/components/scientific/ingestion-wizard";
import { OnboardingFlow } from "@/components/scientific/onboarding-flow";
import { SystemStatusBar } from "@/components/scientific/system-status-bar";

export const metadata = { title: "Onboarding" };

export default function OnboardPage() {
  return (
    <div className="space-y-10">
      <header className="space-y-3">
        <div className="inline-flex items-center gap-2 rounded-[var(--radius-full)] bg-[var(--accent-soft-bg)] px-3 py-1 text-[var(--text-xs)] text-[var(--accent-soft-fg)]">
          <CompassIcon className="size-3.5" />
          Local-first onboarding
        </div>
        <h1 className="text-[var(--text-3xl)] font-semibold leading-tight tracking-[var(--tracking-tight)]">
          Get METAOMIX running in 3 steps.
        </h1>
        <p className="max-w-2xl text-[var(--text-md)] text-[var(--fg-muted)]">
          Pick a local model, choose research areas, and watch the pipeline run live. No
          terminal, no accounts, no telemetry.
        </p>
        <div className="pt-1">
          <SystemStatusBar />
        </div>
      </header>

      <OnboardingFlow />

      <section className="space-y-3">
        <h2 className="text-[var(--text-xl)] font-semibold tracking-[var(--tracking-tight)]">
          Step 1 — Pick a local LLM model
        </h2>
        <p className="text-[var(--text-sm)] text-[var(--fg-muted)]">
          Recommended: <code className="font-mono">qwen2.5:7b</code> for balanced quality and ~12 GB RAM.
        </p>
        <ModelPicker />
      </section>

      <section className="space-y-3">
        <h2 className="text-[var(--text-xl)] font-semibold tracking-[var(--tracking-tight)]">
          Step 2 — Build your dataset index
        </h2>
        <IngestionWizard />
      </section>
    </div>
  );
}
