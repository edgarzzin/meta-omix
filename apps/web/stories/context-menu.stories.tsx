import type { Meta, StoryObj } from "@storybook/react";

import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuLabel,
  ContextMenuSeparator,
  ContextMenuShortcut,
  ContextMenuTrigger,
} from "@/components/ui/context-menu";

const meta: Meta = {
  title: "UI/ContextMenu",
  parameters: { layout: "centered" },
};
export default meta;

type Story = StoryObj;

export const DatasetRow: Story = {
  render: () => (
    <ContextMenu>
      <ContextMenuTrigger asChild>
        <div className="flex h-32 w-96 items-center justify-center rounded-[var(--radius-md)] border border-dashed border-[var(--border-default)] text-[var(--text-sm)] text-[var(--fg-muted)]">
          Right-click anywhere here
        </div>
      </ContextMenuTrigger>
      <ContextMenuContent>
        <ContextMenuLabel>Dataset</ContextMenuLabel>
        <ContextMenuItem>
          Save to collection
          <ContextMenuShortcut>S</ContextMenuShortcut>
        </ContextMenuItem>
        <ContextMenuItem>
          Compare
          <ContextMenuShortcut>C</ContextMenuShortcut>
        </ContextMenuItem>
        <ContextMenuItem>
          Generate report
          <ContextMenuShortcut>R</ContextMenuShortcut>
        </ContextMenuItem>
        <ContextMenuSeparator />
        <ContextMenuItem>Copy accession</ContextMenuItem>
      </ContextMenuContent>
    </ContextMenu>
  ),
};
