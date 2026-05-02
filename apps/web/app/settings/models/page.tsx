"use client";

import { CheckIcon, RocketIcon, SparklesIcon, ZapIcon } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";

import { ModelPicker } from "@/components/scientific/model-picker";
import { SystemStatusBar } from "@/components/scientific/system-status-bar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { useAssignmentsMutation, useProviders } from "@/lib/queries";
import { cn } from "@/lib/utils";

type Task = "summarize" | "embed" | "report";
const TASKS: Task[] = ["summarize", "embed", "report"];

const PRESETS = [
  {
    id: "local",
    name: "Pure local",
    icon: ZapIcon,
    description: "100% on-device. Zero cloud calls.",
    assignments: [
      { task: "summarize" as const, provider: "ai.ollama", model: "qwen2.5:7b" },
      { task: "embed" as const, provider: "ai.local", model: "pritamdeka/S-PubMedBert-MS-MARCO" },
      { task: "report" as const, provider: "ai.ollama", model: "qwen2.5:7b" },
    ],
  },
  {
    id: "best",
    name: "Best quality",
    icon: SparklesIcon,
    description: "Claude Opus + Voyage. Premium output, requires BYOK.",
    assignments: [
      { task: "summarize" as const, provider: "ai.anthropic", model: "claude-opus-4-7" },
      { task: "embed" as const, provider: "ai.voyage", model: "voyage-3-large" },
      { task: "report" as const, provider: "ai.anthropic", model: "claude-opus-4-7" },
    ],
  },
  {
    id: "fast",
    name: "Fast & cheap",
    icon: RocketIcon,
    description: "Haiku for chat, local embed.",
    assignments: [
      { task: "summarize" as const, provider: "ai.anthropic", model: "claude-haiku-4-5-20251001" },
      { task: "embed" as const, provider: "ai.local", model: "pritamdeka/S-PubMedBert-MS-MARCO" },
      { task: "report" as const, provider: "ai.anthropic", model: "claude-haiku-4-5-20251001" },
    ],
  },
];

export default function SettingsModelsPage() {
  const providers = useProviders();
  const mutation = useAssignmentsMutation();

  // FE-GAP-062 — local mirror of the assignments map keyed by task. The UI is
  // optimistic: changes emit to the server on save.
  const [draft, setDraft] = useState<
    Record<Task, { provider: string; model: string | null }>
  >({
    summarize: { provider: "", model: null },
    embed: { provider: "", model: null },
    report: { provider: "", model: null },
  });

  useEffect(() => {
    const next: Record<Task, { provider: string; model: string | null }> = {
      summarize: { provider: "", model: null },
      embed: { provider: "", model: null },
      report: { provider: "", model: null },
    };
    for (const a of providers.data?.assignments ?? []) {
      if (TASKS.includes(a.task as Task)) {
        next[a.task as Task] = { provider: a.provider, model: a.model ?? null };
      }
    }
    setDraft(next);
  }, [providers.data]);

  const activeProviders = (providers.data?.providers ?? []).filter(
    (p) => p.is_local || p.configured,
  );

  const setForTask = (task: Task, partial: Partial<{ provider: string; model: string | null }>) =>
    setDraft((s) => ({ ...s, [task]: { ...s[task], ...partial } }));

  const applyPreset = (preset: (typeof PRESETS)[number]) => {
    const next = { ...draft };
    for (const a of preset.assignments) {
      next[a.task] = { provider: a.provider, model: a.model };
    }
    setDraft(next);
    toast.info(`Loaded preset "${preset.name}". Click Save to apply.`);
  };

  const save = async () => {
    try {
      const payload = TASKS.filter((t) => draft[t].provider).map((t) => ({
        task: t,
        provider: draft[t].provider,
        model: draft[t].model,
      }));
      await mutation.mutateAsync(payload);
      toast.success("Assignments saved");
    } catch (err) {
      toast.error(`Failed: ${(err as Error).message}`);
    }
  };

  return (
    <div className="space-y-6">
      <header className="space-y-2">
        <h1 className="text-[var(--text-2xl)] font-semibold tracking-[var(--tracking-tight)]">
          Models
        </h1>
        <p className="max-w-2xl text-[var(--text-sm)] text-[var(--fg-muted)]">
          Pick provider and model per task. Defaults follow the active local Ollama model;
          BYOK providers light up here once their keys are saved.
        </p>
        <div className="pt-1">
          <SystemStatusBar />
        </div>
      </header>

      <section className="space-y-3">
        <h2 className="overline">Presets</h2>
        <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
          {PRESETS.map((p) => (
            <Card key={p.id} className="cursor-pointer" onClick={() => applyPreset(p)}>
              <CardContent className="space-y-2 p-4">
                <div className="flex items-center gap-2">
                  <p.icon className="size-4 text-[var(--accent-default)]" aria-hidden />
                  <h3 className="text-[var(--text-sm)] font-semibold">{p.name}</h3>
                </div>
                <p className="text-[var(--text-xs)] text-[var(--fg-muted)]">{p.description}</p>
                <div className="flex flex-wrap gap-1">
                  {p.assignments.map((a) => (
                    <Badge key={a.task} variant="neutral">
                      {a.task} · {a.provider.replace("ai.", "")}
                    </Badge>
                  ))}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="overline">Per-task assignment</h2>
        {providers.isLoading ? (
          <Skeleton className="h-48 w-full" />
        ) : (
          <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
            {TASKS.map((task) => (
              <Card key={task}>
                <CardContent className="space-y-3 p-4">
                  <div className="flex items-center justify-between">
                    <Label className="capitalize">{task}</Label>
                    {draft[task].provider ? <CheckIcon className="size-4 text-[var(--green-500)]" /> : null}
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor={`prov-${task}`} className="text-[var(--text-xs)] font-normal">
                      Provider
                    </Label>
                    <Select
                      value={draft[task].provider || undefined}
                      onValueChange={(v) =>
                        setForTask(task, { provider: v, model: null })
                      }
                    >
                      <SelectTrigger id={`prov-${task}`}>
                        <SelectValue placeholder="Choose provider" />
                      </SelectTrigger>
                      <SelectContent>
                        {activeProviders
                          .filter((p) => p.supported_tasks.includes(task))
                          .map((p) => (
                            <SelectItem key={p.domain} value={p.domain}>
                              {p.name}
                            </SelectItem>
                          ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor={`model-${task}`} className="text-[var(--text-xs)] font-normal">
                      Model
                    </Label>
                    <input
                      id={`model-${task}`}
                      placeholder="(optional)"
                      value={draft[task].model ?? ""}
                      onChange={(e) =>
                        setForTask(task, { model: e.target.value || null })
                      }
                      className={cn(
                        "h-[var(--density-input-h)] w-full rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--bg-default)] px-[var(--density-input-px)] text-[var(--text-sm)]",
                        "focus-visible:border-[var(--border-focus)] focus-visible:outline-none",
                      )}
                    />
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
        <div className="flex justify-end">
          <Button onClick={save} loading={mutation.isPending}>
            Save assignments
          </Button>
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="overline">Local models (Ollama)</h2>
        <ModelPicker />
      </section>
    </div>
  );
}
