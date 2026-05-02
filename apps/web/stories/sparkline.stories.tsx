import type { Meta, StoryObj } from "@storybook/react";

import { Sparkline } from "@/components/scientific/sparkline";

const meta: Meta<typeof Sparkline> = {
  title: "Scientific/Sparkline",
  component: Sparkline,
  parameters: { layout: "centered" },
};
export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {
  args: { values: [3, 5, 4, 6, 7, 9, 8, 10, 12, 11, 14, 16, 18] },
};

export const Empty: Story = { args: { values: [] } };

export const Flat: Story = {
  args: { values: Array.from({ length: 20 }, () => 5) },
};

export const Trending: Story = {
  args: {
    values: Array.from({ length: 30 }, (_, i) => i * 1.6 + Math.sin(i / 3) * 4),
  },
};

export const Volatile: Story = {
  args: {
    values: Array.from({ length: 30 }, (_, i) => 50 + Math.sin(i) * 30 + Math.random() * 12),
  },
};
