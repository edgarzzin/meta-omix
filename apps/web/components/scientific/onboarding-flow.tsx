"use client";

import { ArrowRight, CheckCircle2, Circle, CircleAlert, Loader2 } from "lucide-react";
import Link from "next/link";

import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { useOnboardingState } from "@/lib/queries";
import { cn } from "@/lib/utils";

import type { OnboardingStep } from "@/lib/api-types";

export function OnboardingFlow() {
  const { data, isLoading } = useOnboardingState();

  if (isLoading || !data) {
    return (
      <Card>
        <CardContent className="space-y-3 p-6">
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <Skeleton key={i} className="h-12 w-full" />
          ))}
        </CardContent>
      </Card>
    );
  }

  const total = data.steps.length;
  const done = data.steps.filter((s) => s.status === "done").length;
  const pct = Math.round((done / Math.max(total, 1)) * 100);

  return (
    <Card>
      <CardContent className="space-y-5 p-6">
        <div className="flex items-baseline justify-between">
          <h2 className="text-[var(--text-lg)] font-semibold">Getting started</h2>
          <span className="font-mono text-[var(--text-sm)] tabular-nums text-[var(--fg-muted)]">
            {done}/{total} · {pct}%
          </span>
        </div>

        <ol className="space-y-2">
          {data.steps.map((step, idx) => (
            <Step key={step.id} step={step} index={idx + 1} />
          ))}
        </ol>

        {data.completed ? (
          <div className="flex items-center gap-2 rounded-[var(--radius-md)] bg-[var(--accent-soft-bg)] p-3 text-[var(--text-sm)] text-[var(--accent-soft-fg)]">
            <CheckCircle2 className="size-4" />
            All set. Your local index is ready — explore datasets in the search.
          </div>
        ) : null}
      </CardContent>
    </Card>
  );
}

function Step({ step, index }: { step: OnboardingStep; index: number }) {
  const Icon =
    step.status === "done"
      ? CheckCircle2
      : step.status === "in_progress"
        ? Loader2
        : step.status === "blocked"
          ? CircleAlert
          : Circle;
  const colorClass =
    step.status === "done"
      ? "text-[var(--green-500)]"
      : step.status === "ready"
        ? "text-[var(--accent-default)]"
        : step.status === "blocked"
          ? "text-[var(--fg-disabled)]"
          : "text-[var(--ai-default)]";

  return (
    <li
      className={cn(
        "flex items-center gap-3 rounded-[var(--radius-md)] border border-[var(--border-subtle)] bg-[var(--bg-default)] px-4 py-3 transition-colors",
        step.status === "ready" && "border-[var(--accent-default)] bg-[var(--accent-soft-bg)]/40"
      )}
    >
      <Icon
        className={cn(
          "size-5 shrink-0",
          colorClass,
          step.status === "in_progress" && "animate-spin"
        )}
      />
      <div className="min-w-0 flex-1">
        <div className="flex items-baseline gap-2 text-[var(--text-sm)] font-medium text-[var(--fg-default)]">
          <span className="font-mono text-[var(--text-2xs)] text-[var(--fg-subtle)]">
            {String(index).padStart(2, "0")}
          </span>
          {step.title}
        </div>
        <p className="line-clamp-1 text-[var(--text-xs)] text-[var(--fg-muted)]">
          {step.description}
        </p>
      </div>
      {step.cta_label && step.cta_href && step.status !== "done" ? (
        <Button asChild size="sm" variant={step.status === "ready" ? "default" : "outline"} iconRight={<ArrowRight className="size-3.5" />}>
          <Link href={step.cta_href}>{step.cta_label}</Link>
        </Button>
      ) : null}
    </li>
  );
}
