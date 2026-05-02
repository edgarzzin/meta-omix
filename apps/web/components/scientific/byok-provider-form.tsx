"use client";

import { ExternalLink, Eye, EyeOff, KeyIcon, Loader2 } from "lucide-react";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useCreateSecret, useTestSecret } from "@/lib/queries";
import type { ProviderSummary } from "@/lib/api-types";

interface ProviderHints {
  prefix?: string;
  example?: string;
  helper: string;
  defaultLabel?: string;
}

const HINTS: Record<string, ProviderHints> = {
  "ai.anthropic": {
    prefix: "sk-ant-",
    example: "sk-ant-api03-...",
    helper: "Get a key from console.anthropic.com",
    defaultLabel: "Anthropic key",
  },
  "ai.openai": {
    prefix: "sk-",
    example: "sk-proj-...",
    helper: "Get a key from platform.openai.com",
    defaultLabel: "OpenAI key",
  },
  "ai.groq": {
    prefix: "gsk_",
    example: "gsk_...",
    helper: "Get a key from console.groq.com",
    defaultLabel: "Groq key",
  },
  "ai.mistral": {
    helper: "Get a key from console.mistral.ai",
    defaultLabel: "Mistral key",
  },
  "ai.gemini": {
    helper: "Get a key from ai.google.dev",
    defaultLabel: "Gemini key",
  },
  "ai.cohere": {
    helper: "Get a key from dashboard.cohere.com",
    defaultLabel: "Cohere key",
  },
};

export function AddByokDialog({ provider }: { provider: ProviderSummary }) {
  const [open, setOpen] = useState(false);
  const [label, setLabel] = useState(HINTS[provider.domain]?.defaultLabel ?? provider.name);
  const [value, setValue] = useState("");
  const [showValue, setShowValue] = useState(false);

  const create = useCreateSecret();
  const test = useTestSecret();

  const hint = HINTS[provider.domain];

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!value.trim()) {
      toast.error("API key is required.");
      return;
    }
    if (hint?.prefix && !value.trim().startsWith(hint.prefix)) {
      const ok = window.confirm(
        `Key doesn't start with "${hint.prefix}". Save anyway?`
      );
      if (!ok) return;
    }
    try {
      const created = await create.mutateAsync({
        domain: provider.domain,
        label: label || provider.name,
        value: value.trim(),
      });
      try {
        const result = await test.mutateAsync(created.id);
        if (result.ok) {
          toast.success(`Connected to ${provider.name}`);
        } else {
          toast.warning(`${provider.name} saved · test failed: ${result.detail ?? "unknown error"}`);
        }
      } catch {
        toast.success(`${provider.name} saved (test skipped)`);
      }
      setOpen(false);
      setValue("");
    } catch (err) {
      toast.error(`Failed to save: ${(err as Error).message}`);
    }
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm" variant="outline" iconLeft={<KeyIcon className="size-3.5" />}>
          Add key
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Connect {provider.name}</DialogTitle>
          <DialogDescription>
            Keys are encrypted at rest with AES-GCM 256 using a master key from your OS keychain.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="byok-label">Label (optional)</Label>
            <Input
              id="byok-label"
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              placeholder="Personal key"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="byok-value">API key</Label>
            <div className="flex items-stretch gap-2">
              <Input
                id="byok-value"
                type={showValue ? "text" : "password"}
                value={value}
                onChange={(e) => setValue(e.target.value)}
                placeholder={hint?.example ?? "Paste here"}
                autoComplete="off"
                spellCheck={false}
                className="font-mono"
              />
              <Button
                type="button"
                variant="outline"
                size="icon"
                onClick={() => setShowValue((v) => !v)}
                aria-label={showValue ? "Hide" : "Show"}
              >
                {showValue ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
              </Button>
            </div>
            <p className="text-[var(--text-xs)] text-[var(--fg-muted)]">
              {hint?.helper ?? "Key never leaves your machine."}
              {provider.docs_url ? (
                <a
                  href={provider.docs_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="ml-1 inline-flex items-center gap-0.5 text-[var(--accent-default)] hover:underline"
                >
                  Open docs <ExternalLink className="size-3" />
                </a>
              ) : null}
            </p>
          </div>

          <DialogFooter>
            <Button
              type="submit"
              loading={create.isPending || test.isPending}
              iconLeft={
                create.isPending ? <Loader2 className="size-4 animate-spin" /> : undefined
              }
            >
              Save & test
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function ProviderRow({ provider }: { provider: ProviderSummary }) {
  return (
    <div className="flex items-center justify-between rounded-[var(--radius-md)] border border-[var(--border-subtle)] bg-[var(--bg-default)] px-4 py-3">
      <div className="min-w-0">
        <div className="flex items-baseline gap-2">
          <h4 className="text-[var(--text-sm)] font-semibold">{provider.name}</h4>
          {provider.is_local ? <Badge variant="success">local</Badge> : null}
          {provider.configured ? <Badge variant="accent">configured</Badge> : null}
        </div>
        <p className="line-clamp-1 text-[var(--text-xs)] text-[var(--fg-muted)]">
          {provider.description}
        </p>
      </div>
      <div>
        {provider.is_local ? (
          <Badge variant="neutral">no key needed</Badge>
        ) : (
          <AddByokDialog provider={provider} />
        )}
      </div>
    </div>
  );
}
