"use client";

import { useQuery } from "@tanstack/react-query";
import { KeyRoundIcon, ShieldCheckIcon } from "lucide-react";
import Link from "next/link";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { apiClient } from "@/lib/api-client";

interface MasterPasswordStatus {
  source: string;
  is_ready: boolean;
  has_master_password_set: boolean;
  has_keyring_available: boolean;
  secrets_count: number;
}

export default function SecurityPage() {
  const status = useQuery<MasterPasswordStatus>({
    queryKey: ["master-password-status"],
    queryFn: () => apiClient.get("/settings/master-password"),
    staleTime: 60_000,
  });

  return (
    <div className="space-y-6">
      <header className="space-y-2">
        <p className="overline">Settings</p>
        <h1 className="inline-flex items-center gap-2 text-[var(--text-3xl)] font-semibold tracking-[var(--tracking-tight)]">
          <ShieldCheckIcon className="size-7 text-[var(--fg-tertiary)]" strokeWidth={1.5} />
          Security
        </h1>
        <p className="max-w-2xl text-[var(--text-md)] text-[var(--fg-secondary)]">
          Master password protects every BYOK secret with AES-GCM 256. Falls back to OS keychain when available.
        </p>
      </header>

      <section className="card-shell p-5">
        <h2 className="overline mb-3">Master password</h2>
        {status.isLoading ? (
          <Skeleton className="h-20 w-full" />
        ) : status.data ? (
          <div className="space-y-3 text-[var(--text-sm)]">
            <Row label="State">
              {status.data.is_ready ? (
                <Badge variant="success">Unlocked</Badge>
              ) : (
                <Badge variant="warning">Locked</Badge>
              )}
            </Row>
            <Row label="Configured">
              {status.data.has_master_password_set ? (
                <Badge variant="neutral">Set</Badge>
              ) : (
                <Badge variant="neutral">Not set</Badge>
              )}
            </Row>
            <Row label="OS keychain">
              {status.data.has_keyring_available ? (
                <Badge variant="success">Available</Badge>
              ) : (
                <Badge variant="neutral">Unavailable</Badge>
              )}
            </Row>
            <Row label="Source">
              <code className="accession">{status.data.source}</code>
            </Row>
            <Row label="Secrets stored">
              <span className="num">{status.data.secrets_count}</span>
            </Row>
          </div>
        ) : null}
        <div className="mt-4 text-[var(--text-xs)] text-[var(--fg-tertiary)]">
          To set or rotate the master password, the modal opens automatically on first boot or via{" "}
          <Link href="/settings/providers" className="text-[var(--accent-default)] hover:underline">
            <KeyRoundIcon className="inline size-3" strokeWidth={1.75} /> AI providers
          </Link>{" "}
          (any operation requiring a secret).
        </div>
      </section>

      <section className="card-shell p-5">
        <h2 className="overline mb-3">Audit log</h2>
        <p className="mb-3 text-[var(--text-sm)] text-[var(--fg-secondary)]">
          Every secret event (created, rotated, deleted, used, tested) is recorded server-side.
        </p>
        <Button asChild variant="outline" size="sm">
          <Link href="/operations/audit">Open audit log</Link>
        </Button>
      </section>

      <section className="card-shell p-5">
        <h2 className="overline mb-3">Disclosure policy</h2>
        <p className="text-[var(--text-sm)] text-[var(--fg-secondary)]">
          90-day disclosure window. Encryption uses Argon2id (interactive) for key derivation. Report vulnerabilities to{" "}
          <a className="text-[var(--accent-default)] hover:underline" href="mailto:security@metaomix.org">
            security@metaomix.org
          </a>{" "}
          (PGP key in <code className="accession">SECURITY.md</code>).
        </p>
      </section>
    </div>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3 border-b border-[var(--border-subtle)] py-1.5 last:border-b-0">
      <span className="text-[var(--fg-tertiary)]">{label}</span>
      <span>{children}</span>
    </div>
  );
}
