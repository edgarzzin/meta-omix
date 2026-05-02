"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { ExternalLink, KeyRoundIcon, Loader2 } from "lucide-react";
import { useMemo, useState } from "react";
import { type Resolver, useForm } from "react-hook-form";
import { toast } from "sonner";
import { type ZodTypeAny, z } from "zod";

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
import { type ComboboxOption, SearchableCombobox } from "@/components/ui/searchable-combobox";
import type { ProviderSummary } from "@/lib/api-types";
import { useCreateSecret, useTestSecret } from "@/lib/queries";

interface FieldDef {
  name: string;
  label: string;
  type?: "text" | "password";
  helper?: string;
  optional?: boolean;
}

interface DomainSpec {
  domain: string;
  name: string;
  docsUrl?: string;
  primaryField: FieldDef;
  extraFields: FieldDef[];
}

/**
 * Per-domain field map for the BYOK switcher (FE-GAP-060). Adding a new
 * provider here makes the form pivot to its required fields.
 */
const DOMAINS: DomainSpec[] = [
  {
    domain: "ai.anthropic",
    name: "Anthropic",
    docsUrl: "https://console.anthropic.com",
    primaryField: { name: "value", label: "API key", type: "password" },
    extraFields: [],
  },
  {
    domain: "ai.openai",
    name: "OpenAI",
    docsUrl: "https://platform.openai.com",
    primaryField: { name: "value", label: "API key", type: "password" },
    extraFields: [],
  },
  {
    domain: "ai.azure_openai",
    name: "Azure OpenAI",
    docsUrl: "https://learn.microsoft.com/azure/ai-services/openai/",
    primaryField: { name: "value", label: "API key", type: "password" },
    extraFields: [
      { name: "endpoint", label: "Endpoint", helper: "e.g. https://my-resource.openai.azure.com" },
      { name: "deployment_name", label: "Deployment name", helper: "Chat deployment id" },
      { name: "embed_deployment_name", label: "Embed deployment name", optional: true },
      {
        name: "api_version",
        label: "API version",
        helper: "e.g. 2024-08-01-preview",
        optional: true,
      },
    ],
  },
  {
    domain: "ai.bedrock",
    name: "AWS Bedrock",
    docsUrl: "https://docs.aws.amazon.com/bedrock/",
    primaryField: { name: "aws_access_key_id", label: "AWS Access Key ID", type: "text" },
    extraFields: [
      { name: "aws_secret_access_key", label: "AWS Secret Access Key", type: "password" },
      { name: "aws_session_token", label: "AWS Session Token", type: "password", optional: true },
      { name: "region", label: "Region", helper: "e.g. us-east-1" },
    ],
  },
  {
    domain: "ai.groq",
    name: "Groq",
    docsUrl: "https://console.groq.com",
    primaryField: { name: "value", label: "API key", type: "password" },
    extraFields: [],
  },
  {
    domain: "ai.mistral",
    name: "Mistral",
    docsUrl: "https://console.mistral.ai",
    primaryField: { name: "value", label: "API key", type: "password" },
    extraFields: [],
  },
  {
    domain: "ai.gemini",
    name: "Google Gemini",
    docsUrl: "https://ai.google.dev",
    primaryField: { name: "value", label: "API key", type: "password" },
    extraFields: [],
  },
  {
    domain: "ai.cohere",
    name: "Cohere",
    docsUrl: "https://dashboard.cohere.com",
    primaryField: { name: "value", label: "API key", type: "password" },
    extraFields: [],
  },
];

function buildSchema(spec: DomainSpec): ZodTypeAny {
  const shape: Record<string, ZodTypeAny> = {};
  const allFields = [spec.primaryField, ...spec.extraFields];
  for (const f of allFields) {
    let s = z.string();
    if (!f.optional) s = s.min(1, `${f.label} is required`);
    shape[f.name] = f.optional ? s.optional() : s;
  }
  shape.label = z.string().optional();
  return z.object(shape);
}

interface ByokDomainSwitcherProps {
  /** Pre-fetched provider list to seed combobox suggestions. */
  providers: ProviderSummary[];
  /** Optional preselected domain (used when launching from a specific row). */
  initialDomain?: string;
  triggerLabel?: string;
}

export function ByokDomainSwitcher({
  providers,
  initialDomain,
  triggerLabel = "Add provider",
}: ByokDomainSwitcherProps) {
  const [open, setOpen] = useState(false);
  const [domain, setDomain] = useState<string | null>(initialDomain ?? null);

  const cloudOptions = useMemo<ComboboxOption[]>(() => {
    const knownDomains = new Set(DOMAINS.map((d) => d.domain));
    const fromProviders = providers
      .filter((p) => !p.is_local && knownDomains.has(p.domain))
      .map((p) => ({ value: p.domain, label: p.name, description: p.description }));
    // De-duplicate, fall back to DOMAINS list when API hasn't returned them.
    const seen = new Set<string>();
    const out: ComboboxOption[] = [];
    for (const o of fromProviders) {
      if (seen.has(o.value)) continue;
      seen.add(o.value);
      out.push(o);
    }
    for (const d of DOMAINS) {
      if (!seen.has(d.domain)) out.push({ value: d.domain, label: d.name });
    }
    return out;
  }, [providers]);

  const spec = useMemo(() => DOMAINS.find((d) => d.domain === domain) ?? null, [domain]);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm" variant="default" iconLeft={<KeyRoundIcon className="size-3.5" />}>
          {triggerLabel}
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-xl">
        <DialogHeader>
          <DialogTitle>Connect a cloud provider</DialogTitle>
          <DialogDescription>
            Pick a domain and paste the credentials. They are encrypted with AES-GCM 256 against
            your master key and never leave this machine.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-1.5">
          <Label htmlFor="byok-domain">Provider</Label>
          <SearchableCombobox<string>
            options={cloudOptions}
            value={domain}
            onValueChange={setDomain}
            placeholder="Choose provider…"
          />
        </div>

        {spec ? (
          <DomainForm
            spec={spec}
            onCreated={() => {
              setOpen(false);
              setDomain(null);
            }}
          />
        ) : (
          <p className="text-[var(--fg-muted)] text-[var(--text-xs)]">
            Pick a provider above to configure its credentials.
          </p>
        )}
      </DialogContent>
    </Dialog>
  );
}

function DomainForm({ spec, onCreated }: { spec: DomainSpec; onCreated: () => void }) {
  const create = useCreateSecret();
  const test = useTestSecret();
  const schema = useMemo(() => buildSchema(spec), [spec]);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
    watch,
  } = useForm<Record<string, string>>({
    resolver: zodResolver(schema) as Resolver<Record<string, string>>,
    defaultValues: { label: spec.name },
  });

  const onSubmit = handleSubmit(async (values) => {
    // Body shape: primary value + extra fields as `extra`.
    const primary = values[spec.primaryField.name] ?? "";
    const extra: Record<string, unknown> = {};
    for (const f of spec.extraFields) {
      const val = values[f.name];
      if (val) extra[f.name] = val;
    }
    try {
      const created = await create.mutateAsync({
        domain: spec.domain,
        label: values.label || spec.name,
        value: primary,
        extra,
      });
      try {
        const result = await test.mutateAsync(created.id);
        if (result.ok) {
          toast.success(`${spec.name} connected`, {
            description:
              result.latency_ms != null ? `Latency ${result.latency_ms.toFixed(0)} ms` : undefined,
          });
        } else {
          toast.warning(`${spec.name} saved · test failed`, {
            description: result.detail ?? undefined,
          });
        }
      } catch {
        toast.success(`${spec.name} saved (test skipped)`);
      }
      onCreated();
    } catch (err) {
      toast.error(`Failed to save: ${(err as Error).message}`);
    }
  });

  const all = [spec.primaryField, ...spec.extraFields];

  return (
    <form onSubmit={onSubmit} className="space-y-3">
      <div className="space-y-1.5">
        <Label htmlFor="byok-label">Label</Label>
        <Input id="byok-label" {...register("label")} placeholder={spec.name} />
      </div>
      {all.map((field) => (
        <div key={field.name} className="space-y-1.5">
          <Label htmlFor={`byok-${field.name}`}>
            {field.label}
            {field.optional ? (
              <span className="ml-1 text-[var(--fg-muted)] text-[var(--text-2xs)]">(optional)</span>
            ) : null}
          </Label>
          <Input
            id={`byok-${field.name}`}
            type={field.type ?? "text"}
            autoComplete="off"
            spellCheck={false}
            {...register(field.name)}
          />
          {field.helper ? (
            <p className="text-[var(--fg-muted)] text-[var(--text-2xs)]">{field.helper}</p>
          ) : null}
          {errors[field.name] ? (
            <p className="text-[var(--red-500)] text-[var(--text-2xs)]">
              {(errors[field.name] as { message?: string })?.message}
            </p>
          ) : null}
        </div>
      ))}
      {spec.docsUrl ? (
        <a
          href={spec.docsUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1 text-[var(--accent-default)] text-[var(--text-xs)] hover:underline"
        >
          Open {spec.name} docs <ExternalLink className="size-3" />
        </a>
      ) : null}
      <DialogFooter>
        <Button
          type="submit"
          loading={isSubmitting || create.isPending || test.isPending}
          iconLeft={
            isSubmitting || create.isPending ? (
              <Loader2 className="size-4 animate-spin" />
            ) : undefined
          }
        >
          Save & test
        </Button>
      </DialogFooter>
      {/* Render a hidden read of the watched values so RHF doesn't strip the
          field-level error refs while submitting (DevTools-only check). */}
      <input type="hidden" value={JSON.stringify(watch())} readOnly hidden />
    </form>
  );
}
