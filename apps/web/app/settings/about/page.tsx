import { Card, CardContent } from "@/components/ui/card";

export const metadata = { title: "About" };

export default function AboutPage() {
  return (
    <div className="space-y-6">
      <header className="space-y-1">
        <h1 className="text-[var(--text-2xl)] font-semibold tracking-[var(--tracking-tight)]">
          About METAOMIX
        </h1>
      </header>

      <Card>
        <CardContent className="space-y-2 p-5 text-[var(--text-sm)]">
          <Line label="Version" value="0.1.0 (pre-alpha)" />
          <Line label="License" value="Apache 2.0" />
          <Line label="Source" value="https://github.com/metaomix/metaomix" />
          <Line label="Project docs" value="metaomix-project.md · STACK.md · FRONTEND.md" />
        </CardContent>
      </Card>
    </div>
  );
}

function Line({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-baseline justify-between gap-4">
      <span className="text-[var(--fg-muted)]">{label}</span>
      <code className="font-mono text-[var(--text-xs)]">{value}</code>
    </div>
  );
}
