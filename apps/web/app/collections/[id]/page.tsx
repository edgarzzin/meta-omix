"use client";

import {
  closestCenter,
  DndContext,
  type DragEndEvent,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
} from "@dnd-kit/core";
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, DownloadIcon, GripVerticalIcon } from "lucide-react";
import Link from "next/link";
import { use, useEffect, useState } from "react";

import { ScoreBadge } from "@/components/scientific/score-badge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { ErrorState } from "@/components/ui/error-state";
import { Skeleton } from "@/components/ui/skeleton";
import { apiClient, ApiError } from "@/lib/api-client";
import type { CollectionDetail, CollectionItem } from "@/lib/api-types";

interface PageProps {
  params: Promise<{ id: string }>;
}

export default function CollectionDetailPage({ params }: PageProps) {
  const { id } = use(params);
  const qc = useQueryClient();
  const collection = useQuery<CollectionDetail>({
    queryKey: ["collection", id],
    queryFn: () => apiClient.get<CollectionDetail>(`/collections/${id}`),
  });

  const [order, setOrder] = useState<CollectionItem[]>([]);
  useEffect(() => {
    if (collection.data) setOrder(collection.data.items);
  }, [collection.data]);

  const reorder = useMutation({
    mutationFn: (newOrder: CollectionItem[]) =>
      apiClient.put<void>(`/collections/${id}/order`, {
        dataset_ids: newOrder.map((i) => i.dataset.id),
      }),
    onError: () => {
      qc.invalidateQueries({ queryKey: ["collection", id] });
    },
  });

  const removeItem = useMutation({
    mutationFn: (datasetId: string) =>
      apiClient.delete<void>(`/collections/${id}/items/${datasetId}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["collection", id] }),
  });

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  if (collection.isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-9 w-64" />
        <Skeleton className="h-32 w-full" />
      </div>
    );
  }
  if (collection.error) {
    return (
      <ErrorState
        title="Couldn't load this collection"
        description={(collection.error as ApiError).message}
        onRetry={() => collection.refetch()}
      />
    );
  }
  if (!collection.data) return null;

  const exportUrl = `/api/v1/collections/${id}/export.json`;
  const onDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    const oldIdx = order.findIndex((i) => i.dataset.id === active.id);
    const newIdx = order.findIndex((i) => i.dataset.id === over.id);
    if (oldIdx < 0 || newIdx < 0) return;
    const next = arrayMove(order, oldIdx, newIdx);
    setOrder(next);
    reorder.mutate(next);
  };

  return (
    <div className="space-y-6">
      <div>
        <Button asChild variant="ghost" size="sm" iconLeft={<ArrowLeft className="size-3.5" />}>
          <Link href="/collections">Back to collections</Link>
        </Button>
      </div>

      <header className="flex flex-wrap items-baseline justify-between gap-3">
        <div>
          <h1 className="text-[var(--text-2xl)] font-semibold tracking-[var(--tracking-tight)]">
            {collection.data.name}
          </h1>
          <p className="text-[var(--text-sm)] text-[var(--fg-muted)]">
            {collection.data.description ?? "No description."}
          </p>
        </div>
        <Button
          asChild
          variant="outline"
          size="sm"
          iconLeft={<DownloadIcon className="size-3.5" />}
        >
          <a href={exportUrl} target="_blank" rel="noopener noreferrer">
            Export JSON
          </a>
        </Button>
      </header>

      {order.length === 0 ? (
        <EmptyState
          title="This collection is empty"
          description="Open any dataset and click 'Save to collection'."
        />
      ) : (
        <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
          <SortableContext
            items={order.map((i) => i.dataset.id)}
            strategy={verticalListSortingStrategy}
          >
            <ul className="space-y-2">
              {order.map((item) => (
                <SortableRow
                  key={item.dataset.id}
                  item={item}
                  onRemove={() => removeItem.mutate(item.dataset.id)}
                />
              ))}
            </ul>
          </SortableContext>
        </DndContext>
      )}
    </div>
  );
}

function SortableRow({
  item,
  onRemove,
}: {
  item: CollectionItem;
  onRemove: () => void;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: item.dataset.id,
  });
  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.6 : 1,
  };
  return (
    <li
      ref={setNodeRef}
      style={style}
      className="group flex items-center gap-3 rounded-[var(--radius-md)] border border-[var(--border-subtle)] bg-[var(--bg-default)] p-3"
    >
      <button
        type="button"
        className="cursor-grab rounded-[var(--radius-sm)] p-1 text-[var(--fg-subtle)] hover:bg-[var(--bg-subtle)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--accent-default)]"
        aria-label={`Drag ${item.dataset.title}`}
        {...attributes}
        {...listeners}
      >
        <GripVerticalIcon className="size-4" />
      </button>
      <ScoreBadge value={item.dataset.opportunity_score} />
      <Link
        href={`/dataset/${item.dataset.id}`}
        className="min-w-0 flex-1 text-[var(--text-sm)] hover:underline"
      >
        <div className="truncate font-medium">{item.dataset.title}</div>
        <div className="truncate text-[var(--text-xs)] text-[var(--fg-muted)]">
          {item.dataset.source}:{item.dataset.external_id}
          {item.dataset.disease ? ` · ${item.dataset.disease}` : ""}
        </div>
      </Link>
      <Badge variant="neutral">#{item.position + 1}</Badge>
      <Button variant="ghost" size="sm" onClick={onRemove} aria-label={`Remove ${item.dataset.title}`}>
        Remove
      </Button>
    </li>
  );
}
