import type { Meta, StoryObj } from "@storybook/react";

import { CitationTimeline } from "@/components/scientific/citation-timeline";

const meta: Meta<typeof CitationTimeline> = {
  title: "Scientific/CitationTimeline",
  component: CitationTimeline,
};
export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {
  args: {
    points: [
      { year: 2018, citations: 1, kind: "original", label: "Smith et al., 2018" },
      { year: 2020, citations: 4, kind: "reanalysis", label: "Jones 2020" },
      { year: 2022, citations: 7, kind: "reanalysis", label: "Patel 2022" },
      { year: 2024, citations: 12, kind: "reanalysis", label: "Liu 2024" },
    ],
  },
};

export const Empty: Story = { args: { points: [] } };
