"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { BookmarkIcon, FolderPlusIcon, Trash2Icon } from "lucide-react";
import Link from "next/link";
import { useState } from "react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { ErrorState } from "@/components/ui/error-state";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { apiClient, ApiError } from "@/lib/api-client";
import type { CollectionRead } from "@/lib/api-types";

export default function CollectionsPage() {
  const qc = useQueryClient();
  const collections = useQuery<CollectionRead[]>({
    queryKey: ["collections"],
    queryFn: () => apiClient.get<CollectionRead[]>("/collections"),
  });

  const [name, setName] = useState("");
  const create = useMutation({
    mutationFn: () =>
      apiClient.post<CollectionRead>("/collections", { name }),
    onSuccess: () => {
      setName("");
      qc.invalidateQueries({ queryKey: ["collections"] });
    },
  });

  const remove = useMutation({
    mutationFn: (id: string) => apiClient.delete<void>(`/collections/${id}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["collections"] }),
  });

  return (
    <div className="space-y-6">
      <header className="space-y-1">
        <h1 className="text-[var(--text-2xl)] font-semibold tracking-[var(--tracking-tight)]">
          Collections
        </h1>
        <p className="text-[var(--text-sm)] text-[var(--fg-muted)]">
          Save datasets you want to revisit, group them by topic, drag to reorder, and export as JSON.
        </p>
      </header>

      <form
        className="flex flex-wrap items-center gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          if (name.trim()) create.mutate();
        }}
      >
        <Input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="New collection name"
          aria-label="Collection name"
          className="max-w-xs"
        />
        <Button
          type="submit"
          variant="default"
          iconLeft={<FolderPlusIcon className="size-4" />}
          disabled={!name.trim() || create.isPending}
        >
          Create
        </Button>
        {create.error ? (
          <span className="text-[var(--text-xs)] text-[var(--red-500)]">
            {(create.error as ApiError).message}
          </span>
        ) : null}
      </form>

      {collections.isLoading ? (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 6 }, (_, i) => (
            <Skeleton key={i} className="h-28" />
          ))}
        </div>
      ) : collections.error ? (
        <ErrorState
          title="Couldn't load collections"
          description={(collections.error as ApiError).message}
          onRetry={() => collections.refetch()}
        />
      ) : collections.data && collections.data.length > 0 ? (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
          {collections.data.map((c) => (
            <article
              key={c.id}
              className="group rounded-[var(--radius-lg)] border border-[var(--border-subtle)] bg-[var(--bg-default)] p-4 transition-colors hover:border-[var(--accent-default)] motion-reduce:transition-none"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <Link
                    href={`/collections/${c.id}`}
                    className="block text-[var(--text-md)] font-semibold truncate hover:underline"
                  >
                    {c.name}
                  </Link>
                  <p className="text-[var(--text-xs)] text-[var(--fg-muted)] line-clamp-2">
                    {c.description ?? "No description."}
                  </p>
                </div>
                <Badge variant="neutral">{c.item_count} items</Badge>
              </div>
              <footer className="mt-3 flex items-center justify-between gap-2">
                <span className="text-[var(--text-2xs)] uppercase tracking-[var(--tracking-wide)] text-[var(--fg-subtle)]">
                  {c.slug}
                </span>
                <Button
                  variant="ghost"
                  size="sm"
                  iconLeft={<Trash2Icon className="size-3.5" />}
                  onClick={() => {
                    if (window.confirm(`Delete collection "${c.name}"?`)) {
                      remove.mutate(c.id);
                    }
                  }}
                  aria-label={`Delete ${c.name}`}
                >
                  Delete
                </Button>
              </footer>
            </article>
          ))}
        </div>
      ) : (
        <EmptyState
          illustration={<BookmarkIcon className="size-10" />}
          title="No collections yet"
          description="Click 'Create' above or 'Save' on any dataset to add it to your first collection."
        />
      )}
    </div>
  );
}
