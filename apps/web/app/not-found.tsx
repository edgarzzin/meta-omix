import Link from "next/link";

import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center gap-4 text-center">
      <p className="font-mono text-[var(--text-2xs)] uppercase tracking-[var(--tracking-wide)] text-[var(--fg-subtle)]">
        404
      </p>
      <h1 className="text-[var(--text-3xl)] font-semibold tracking-[var(--tracking-tight)]">
        Nothing here.
      </h1>
      <p className="max-w-md text-[var(--text-sm)] text-[var(--fg-muted)]">
        The page you're looking for doesn't exist or has moved. Try the search or jump back home.
      </p>
      <div className="flex gap-2">
        <Button asChild>
          <Link href="/">Home</Link>
        </Button>
        <Button asChild variant="outline">
          <Link href="/search">Search</Link>
        </Button>
      </div>
    </div>
  );
}
