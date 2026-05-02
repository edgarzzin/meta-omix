"use client";

import { CheckCircle2, CircleAlert, CircleX, Database, HardDrive, Network, Server, Sparkles } from "lucide-react";

import { useSystemStatus } from "@/lib/queries";
import { cn } from "@/lib/utils";

import { Skeleton } from "@/components/ui/skeleton";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";

const Icons = {
  api: Server,
  database: Database,
  redis: HardDrive,
  minio: HardDrive,
  ollama: Sparkles,
} as const;

type ServiceKey = keyof typeof Icons;

const LABELS: Record<ServiceKey, string> = {
  api: "API",
  database: "Postgres",
  redis: "Redis",
  minio: "MinIO",
  ollama: "Ollama",
};

export function SystemStatusBar({ compact = false }: { compact?: boolean }) {
  const { data, isLoading } = useSystemStatus();

  if (isLoading || !data) {
    return (
      <div className="flex items-center gap-2">
        {[0, 1, 2, 3, 4].map((i) => (
          <Skeleton key={i} className="h-5 w-16" />
        ))}
      </div>
    );
  }

  const services: ServiceKey[] = ["api", "database", "redis", "minio", "ollama"];
  return (
    <TooltipProvider delayDuration={150}>
      <div
        className={cn(
          "inline-flex items-center gap-2 rounded-[var(--radius-full)] border border-[var(--border-subtle)] bg-[var(--bg-default)] px-2 py-1",
          compact && "text-[var(--text-2xs)]"
        )}
        role="status"
        aria-label="System status"
      >
        <NetworkLeader status={data.network_status} />
        {services.map((s) => {
          const svc = data[s];
          const Icon = Icons[s];
          const ok = svc.healthy;
          return (
            <Tooltip key={s}>
              <TooltipTrigger asChild>
                <span
                  className={cn(
                    "inline-flex items-center gap-1 rounded-[var(--radius-full)] px-1.5 py-0.5 text-[var(--text-2xs)]",
                    ok
                      ? "text-[var(--green-600)]"
                      : "text-[var(--red-600)]"
                  )}
                >
                  <Icon className="size-3" aria-hidden />
                  <span className="hidden md:inline">{LABELS[s]}</span>
                  <span
                    className={cn(
                      "size-1.5 rounded-full",
                      ok ? "bg-[var(--green-500)]" : "bg-[var(--red-500)]"
                    )}
                    aria-hidden
                  />
                </span>
              </TooltipTrigger>
              <TooltipContent side="bottom">
                <div className="text-left">
                  <div className="font-medium">{LABELS[s]} · {ok ? "online" : "offline"}</div>
                  {svc.detail ? (
                    <div className="text-[var(--fg-subtle)]">{svc.detail}</div>
                  ) : null}
                  {svc.latency_ms !== null && svc.latency_ms !== undefined ? (
                    <div className="text-[var(--fg-subtle)]">
                      latency {svc.latency_ms} ms
                    </div>
                  ) : null}
                </div>
              </TooltipContent>
            </Tooltip>
          );
        })}
      </div>
    </TooltipProvider>
  );
}

function NetworkLeader({ status }: { status: "online" | "offline" | "degraded" }) {
  const Icon = status === "online" ? CheckCircle2 : status === "degraded" ? CircleAlert : CircleX;
  const color =
    status === "online"
      ? "text-[var(--green-500)]"
      : status === "degraded"
        ? "text-[var(--amber-500)]"
        : "text-[var(--red-500)]";
  return (
    <span className={cn("inline-flex items-center gap-1 text-[var(--text-2xs)]", color)}>
      <Icon className="size-3" aria-hidden />
      <Network className="size-3 opacity-70" aria-hidden />
    </span>
  );
}
