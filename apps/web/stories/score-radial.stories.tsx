import type { Meta, StoryObj } from "@storybook/react";

import { ScoreRadial } from "@/components/scientific/score-radial";

const meta: Meta<typeof ScoreRadial> = {
  title: "Scientific/ScoreRadial",
  component: ScoreRadial,
  args: { value: 78 },
};

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const HighScore: Story = { args: { value: 92 } };
export const LowScore: Story = { args: { value: 18 } };
export const Unknown: Story = { args: { value: null } };

export const WithSubArcs: Story = {
  args: {
    value: 73,
    components: [
      { key: "sample", label: "Sample size", value: 80, weight: 0.30 },
      { key: "metadata", label: "Metadata", value: 65, weight: 0.25 },
      { key: "underexploration", label: "Under-exploration", value: 88, weight: 0.20 },
      { key: "disease", label: "Disease", value: 72, weight: 0.15 },
      { key: "data_type", label: "Data type", value: 60, weight: 0.05 },
      { key: "recency", label: "Recency", value: 50, weight: 0.05 },
    ],
  },
};
