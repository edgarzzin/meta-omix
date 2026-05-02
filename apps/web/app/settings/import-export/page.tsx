"use client";

import { CheckCircle2Icon, DownloadIcon, UploadIcon } from "lucide-react";
import { useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import { useExportConfig, useImportConfig } from "@/lib/queries";

export default function ImportExportPage() {
  const exp = useExportConfig();
  const imp = useImportConfig();
  const fileRef = useRef<HTMLInputElement>(null);
  const [importedCount, setImportedCount] = useState<number | null>(null);

  const onExport = async () => {
    const data = await exp.mutateAsync();
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `metaomix-config-${Date.now()}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const onImport = async (file: File) => {
    const text = await file.text();
    const parsed = JSON.parse(text);
    const result = await imp.mutateAsync(parsed);
    setImportedCount(result.created_placeholders);
  };

  return (
    <div className="space-y-6">
      <header className="space-y-2">
        <p className="overline">Settings</p>
        <h1 className="inline-flex items-center gap-2 text-[var(--text-3xl)] font-semibold tracking-[var(--tracking-tight)]">
          <DownloadIcon className="size-7 text-[var(--fg-tertiary)]" strokeWidth={1.5} />
          Import / Export
        </h1>
        <p className="max-w-2xl text-[var(--text-md)] text-[var(--fg-secondary)]">
          Move configuration between machines. Secrets are{" "}
          <span className="font-medium text-[var(--amber-500)]">never exported</span> — only domains, labels, and assignments.
          Re-paste keys after import.
        </p>
      </header>

      <section className="card-shell p-5">
        <h2 className="overline mb-3">Export</h2>
        <p className="mb-3 text-[var(--text-sm)] text-[var(--fg-secondary)]">
          Downloads a JSON snapshot of all provider domains, model assignments, and labels.
        </p>
        <Button
          onClick={onExport}
          disabled={exp.isPending}
          iconLeft={<DownloadIcon className="size-3.5" />}
        >
          {exp.isPending ? "Building…" : "Export config (no secrets)"}
        </Button>
      </section>

      <section className="card-shell p-5">
        <h2 className="overline mb-3">Import</h2>
        <p className="mb-3 text-[var(--text-sm)] text-[var(--fg-secondary)]">
          Upload a previously exported JSON. Provider domains will be re-created as inactive placeholders for you to paste new keys into.
        </p>
        <input
          ref={fileRef}
          type="file"
          accept="application/json,.json"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) onImport(f);
          }}
        />
        <Button
          onClick={() => fileRef.current?.click()}
          variant="outline"
          iconLeft={<UploadIcon className="size-3.5" />}
          disabled={imp.isPending}
        >
          {imp.isPending ? "Uploading…" : "Choose file…"}
        </Button>
        {importedCount !== null ? (
          <p className="mt-3 inline-flex items-center gap-2 text-[var(--text-sm)] text-[var(--green-500)]">
            <CheckCircle2Icon className="size-4" strokeWidth={1.75} />
            Imported {importedCount} placeholder{importedCount === 1 ? "" : "s"}. Re-paste keys in{" "}
            <a href="/settings/providers" className="text-[var(--accent-default)] hover:underline">
              AI providers
            </a>
            .
          </p>
        ) : null}
      </section>
    </div>
  );
}
