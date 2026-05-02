import type { Meta, StoryObj } from "@storybook/react";

import { HoverCard, HoverCardContent, HoverCardTrigger } from "@/components/ui/hover-card";

const meta: Meta = {
  title: "UI/HoverCard",
  parameters: { layout: "centered" },
};
export default meta;

type Story = StoryObj;

export const DatasetPreview: Story = {
  render: () => (
    <HoverCard openDelay={120}>
      <HoverCardTrigger asChild>
        <button className="text-[var(--accent-default)] underline-offset-4 hover:underline">
          GSE12345
        </button>
      </HoverCardTrigger>
      <HoverCardContent>
        <div className="space-y-1">
          <p className="text-[var(--text-sm)] font-semibold">GSE12345 — Bulk RNA-seq, Lung adenocarcinoma</p>
          <p className="text-[var(--text-2xs)] text-[var(--fg-muted)]">
            120 samples · 2024 · score 78
          </p>
          <p className="text-[var(--text-xs)] leading-snug text-[var(--fg-secondary)]">
            Five-batch tumor biopsy cohort with paired matched normals. Three timepoints across
            disease progression. Underexplored — only 4 papers cited.
          </p>
        </div>
      </HoverCardContent>
    </HoverCard>
  ),
};
