"use client";

import { LockIcon, ShieldCheckIcon } from "lucide-react";

import { ByokDomainSwitcher } from "@/components/scientific/byok-domain-switcher";
import { ProviderRow } from "@/components/scientific/byok-provider-form";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { useProviders } from "@/lib/queries";

export default function ProvidersPage() {
  const { data, isLoading } = useProviders();

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-baseline justify-between gap-3">
        <div className="space-y-2">
          <h1 className="text-[var(--text-2xl)] font-semibold tracking-[var(--tracking-tight)]">
            AI Providers
          </h1>
          <p className="max-w-2xl text-[var(--text-sm)] text-[var(--fg-muted)]">
            Default uses Ollama locally — no key required. Optionally connect cloud providers
            (BYOK). Keys are encrypted with AES-GCM 256 and never leave your machine.
          </p>
        </div>
        {/* FE-GAP-060 — domain switcher with dynamic per-provider fields. */}
        {data ? <ByokDomainSwitcher providers={data.providers} /> : null}
      </header>

      <Card>
        <CardContent className="flex items-center gap-3 p-4">
          <div className="rounded-[var(--radius-md)] bg-[var(--accent-soft-bg)] p-2 text-[var(--accent-default)]">
            <ShieldCheckIcon className="size-5" />
          </div>
          <div className="text-[var(--text-sm)]">
            <div className="font-medium">Encrypted at rest, never transmitted to us.</div>
            <div className="text-[var(--fg-muted)]">
              Master key derived from your OS keychain, or from a master password (Argon2id).
            </div>
          </div>
        </CardContent>
      </Card>

      {isLoading ? (
        <div className="space-y-2">
          {[0, 1, 2, 3, 4].map((i) => (
            <Skeleton key={i} className="h-16 w-full" />
          ))}
        </div>
      ) : null}

      {data ? (
        <>
          <section className="space-y-2">
            <h2 className="text-[var(--text-2xs)] uppercase tracking-[var(--tracking-wide)] text-[var(--fg-subtle)]">
              Local
            </h2>
            <div className="space-y-2">
              {data.providers
                .filter((p) => p.is_local)
                .map((p) => (
                  <ProviderRow key={p.domain + p.name} provider={p} />
                ))}
            </div>
          </section>

          <section className="space-y-2">
            <h2 className="flex items-center gap-2 text-[var(--text-2xs)] uppercase tracking-[var(--tracking-wide)] text-[var(--fg-subtle)]">
              Cloud (BYOK) <LockIcon className="size-3" />
              <Badge variant="neutral">opt-in</Badge>
            </h2>
            <div className="space-y-2">
              {data.providers
                .filter((p) => !p.is_local)
                .map((p) => (
                  <ProviderRow key={p.domain + p.name} provider={p} />
                ))}
            </div>
          </section>
        </>
      ) : null}
    </div>
  );
}
