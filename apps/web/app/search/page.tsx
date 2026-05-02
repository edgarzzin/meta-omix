import { SearchIcon } from "lucide-react";
import { Suspense } from "react";

import { EmptyState } from "@/components/ui/empty-state";

import { SearchView } from "./search-view";

export const metadata = { title: "Search" };
export const dynamic = "force-dynamic";

export default function SearchPage() {
  return (
    <div className="space-y-6">
      <header className="flex items-baseline justify-between">
        <h1 className="text-[var(--text-2xl)] font-semibold tracking-[var(--tracking-tight)]">
          Search datasets
        </h1>
        <span className="text-[var(--text-xs)] text-[var(--fg-subtle)]">
          Filters sync to the URL.
        </span>
      </header>
      <Suspense
        fallback={
          <EmptyState
            illustration={<SearchIcon className="size-10" />}
            title="Loading search…"
            description="Initializing the index."
          />
        }
      >
        <SearchView
          fallback={
            <EmptyState
              illustration={<SearchIcon className="size-10" />}
              title="Start exploring"
              description="Type a disease, organism, or keyword to find underexplored datasets."
            />
          }
        />
      </Suspense>
    </div>
  );
}
