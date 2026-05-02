"use client";

import { CheckCircle2, Cpu, Download, HardDrive, Sparkles, Trash2 } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import {
  useDeleteOllamaModel,
  useRecommendedModels,
  useSystemStatus,
} from "@/lib/queries";
import { ollamaPullSSEUrl, streamSSE } from "@/lib/sse";
import { cn } from "@/lib/utils";
import { formatGB } from "@/lib/format";
import type { OllamaModel, RecommendedModel } from "@/lib/api-types";

const TIER_LABEL: Record<RecommendedModel["tier"], { label: string; tone: string }> = {
  minimum: { label: "Minimum", tone: "text-[var(--fg-muted)]" },
  balanced: { label: "Recommended", tone: "text-[var(--accent-soft-fg)]" },
  advanced: { label: "Advanced", tone: "text-[var(--ai-soft-fg)]" },
  flagship: { label: "Flagship", tone: "text-[var(--accent-700)]" },
  embedding: { label: "Embeddings", tone: "text-[var(--fg-muted)]" },
};

interface PullState {
  active: boolean;
  progress: number | null;
  message: string;
  error: string | null;
}

export function ModelPicker() {
  const recommended = useRecommendedModels();
  const status = useSystemStatus();
  const installed: OllamaModel[] = status.data?.ollama_models ?? [];
  const installedNames = useMemo(() => new Set(installed.map((m) => m.name)), [installed]);

  const [pulls, setPulls] = useState<Record<string, PullState>>({});
  const deleter = useDeleteOllamaModel();

  useEffect(() => {
    if (status.data?.active_chat_model && Object.keys(pulls).length === 0) {
      // already aligned
    }
  }, [status.data?.active_chat_model, pulls]);

  if (recommended.isLoading) {
    return (
      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
        {[0, 1, 2, 3].map((i) => (
          <Skeleton key={i} className="h-32 w-full" />
        ))}
      </div>
    );
  }

  async function handlePull(modelName: string) {
    setPulls((prev) => ({
      ...prev,
      [modelName]: { active: true, progress: null, message: "Connecting…", error: null },
    }));
    const session = await streamSSE(
      ollamaPullSSEUrl(),
      { name: modelName },
      {
        onJson: (parsed) => {
          const obj = parsed as {
            status?: string;
            progress?: number | null;
            error?: string;
          };
          setPulls((prev) => ({
            ...prev,
            [modelName]: {
              active: !(obj.status === "success"),
              progress: obj.progress ?? prev[modelName]?.progress ?? null,
              message: obj.status ?? "pulling",
              error: obj.error ?? null,
            },
          }));
          if (obj.status === "success") {
            toast.success(`${modelName} ready`);
            status.refetch();
          }
        },
        onError: (err) => {
          setPulls((prev) => ({
            ...prev,
            [modelName]: {
              active: false,
              progress: null,
              message: "error",
              error: String((err as Error).message ?? err),
            },
          }));
          toast.error(`Failed to pull ${modelName}`);
        },
        onComplete: () => {
          setPulls((prev) => {
            const cur = prev[modelName];
            if (!cur) return prev;
            return { ...prev, [modelName]: { ...cur, active: false } };
          });
        },
      }
    );
    return session;
  }

  async function handleDelete(modelName: string) {
    try {
      await deleter.mutateAsync(modelName);
      toast.success(`${modelName} removed`);
    } catch (err) {
      toast.error(`Failed to delete ${modelName}: ${(err as Error).message}`);
    }
  }

  const cards: RecommendedModel[] = recommended.data ?? [];

  return (
    <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
      {cards.map((m) => {
        const isInstalled = installedNames.has(m.name);
        const pull = pulls[m.name];
        const installedRecord = installed.find((i) => i.name === m.name);
        const isActive = status.data?.active_chat_model === m.name;
        return (
          <Card
            key={m.name}
            className={cn(
              "relative",
              isActive && "border-[var(--accent-default)] shadow-[var(--shadow-low)]"
            )}
          >
            <CardContent className="flex flex-col gap-3 p-5">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-baseline gap-2">
                  <h4 className="text-[var(--text-md)] font-semibold">{m.label}</h4>
                  {m.is_default ? <Badge variant="accent">default</Badge> : null}
                  {isActive ? (
                    <Badge variant="success">
                      <CheckCircle2 className="size-3" /> active
                    </Badge>
                  ) : null}
                </div>
                <span className={cn("text-[var(--text-2xs)] uppercase tracking-[var(--tracking-wide)]", TIER_LABEL[m.tier].tone)}>
                  {TIER_LABEL[m.tier].label}
                </span>
              </div>

              <code className="font-mono text-[var(--text-xs)] text-[var(--fg-muted)]">
                {m.name}
              </code>

              <p className="text-[var(--text-sm)] leading-snug text-[var(--fg-muted)]">
                {m.description}
              </p>

              <div className="flex flex-wrap gap-x-4 gap-y-1 text-[var(--text-xs)] text-[var(--fg-muted)]">
                <Stat icon={HardDrive} label="size" value={`${m.size_gb.toFixed(1)} GB`} />
                <Stat icon={Cpu} label="RAM min" value={`${m.ram_gb_min} GB`} />
                <Stat icon={Cpu} label="recommended" value={`${m.ram_gb_recommended} GB`} />
              </div>

              <div className="flex flex-wrap gap-1">
                {m.capabilities.map((c) => (
                  <Badge key={c} variant="neutral">
                    {c}
                  </Badge>
                ))}
              </div>

              {pull?.active ? (
                <div className="space-y-1">
                  <Progress
                    value={pull.progress}
                    indeterminate={pull.progress === null}
                    tone="ai"
                  />
                  <div className="flex items-baseline justify-between text-[var(--text-xs)] text-[var(--fg-muted)]">
                    <span>{pull.message}</span>
                    {pull.progress !== null ? (
                      <span className="font-mono tabular-nums">
                        {Math.round(pull.progress * 100)}%
                      </span>
                    ) : null}
                  </div>
                </div>
              ) : null}

              <div className="mt-1 flex items-center gap-2">
                {isInstalled ? (
                  <>
                    <Badge variant="success">
                      <CheckCircle2 className="size-3" /> installed
                      {installedRecord ? ` · ${formatGB(installedRecord.size_bytes)}` : null}
                    </Badge>
                    <AlertDialog>
                      <AlertDialogTrigger asChild>
                        <Button
                          variant="ghost"
                          size="sm"
                          iconLeft={<Trash2 className="size-3.5" />}
                          className="ml-auto"
                        >
                          Remove
                        </Button>
                      </AlertDialogTrigger>
                      <AlertDialogContent>
                        <AlertDialogHeader>
                          <AlertDialogTitle>Remove {m.name}?</AlertDialogTitle>
                          <AlertDialogDescription>
                            This deletes the model files (~{m.size_gb.toFixed(1)} GB) from
                            your machine. You can re-pull anytime.
                          </AlertDialogDescription>
                        </AlertDialogHeader>
                        <AlertDialogFooter>
                          <AlertDialogCancel>Cancel</AlertDialogCancel>
                          <AlertDialogAction onClick={() => handleDelete(m.name)}>
                            Remove
                          </AlertDialogAction>
                        </AlertDialogFooter>
                      </AlertDialogContent>
                    </AlertDialog>
                  </>
                ) : (
                  <Button
                    onClick={() => handlePull(m.name)}
                    disabled={pull?.active}
                    variant="ai"
                    size="sm"
                    iconLeft={pull?.active ? undefined : <Download className="size-3.5" />}
                    loading={pull?.active}
                  >
                    {pull?.active ? "Pulling…" : "Pull"}
                  </Button>
                )}
              </div>
            </CardContent>
          </Card>
        );
      })}

      {installed.length > 0 ? (
        <Card className="md:col-span-2">
          <CardContent className="flex flex-col gap-3 p-5">
            <h4 className="text-[var(--text-md)] font-semibold">Installed (not in catalog)</h4>
            <ul className="grid grid-cols-1 gap-2 md:grid-cols-2">
              {installed
                .filter((m) => !cards.some((c) => c.name === m.name))
                .map((m) => (
                  <li
                    key={m.name}
                    className="flex items-center justify-between rounded-[var(--radius-md)] border border-[var(--border-subtle)] bg-[var(--bg-default)] px-3 py-2"
                  >
                    <div className="flex flex-col">
                      <code className="font-mono text-[var(--text-xs)]">{m.name}</code>
                      <span className="text-[var(--text-2xs)] text-[var(--fg-subtle)]">
                        {formatGB(m.size_bytes)}
                        {m.parameter_size ? ` · ${m.parameter_size}` : ""}
                        {m.quantization ? ` · ${m.quantization}` : ""}
                      </span>
                    </div>
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => handleDelete(m.name)}
                      aria-label={`Remove ${m.name}`}
                    >
                      <Trash2 className="size-4" />
                    </Button>
                  </li>
                ))}
            </ul>
          </CardContent>
        </Card>
      ) : null}
    </div>
  );
}

function Stat({
  icon: Icon,
  label,
  value,
}: {
  icon: typeof Sparkles;
  label: string;
  value: string;
}) {
  return (
    <span className="inline-flex items-center gap-1">
      <Icon className="size-3" aria-hidden />
      <span className="font-mono tabular-nums text-[var(--fg-default)]">{value}</span>
      <span>{label}</span>
    </span>
  );
}
