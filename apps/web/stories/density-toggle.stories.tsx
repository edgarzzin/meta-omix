import type { Meta, StoryObj } from "@storybook/react";

import { DensityToggle } from "@/components/layout/density-toggle";

const meta: Meta<typeof DensityToggle> = {
  title: "Layout/DensityToggle",
  component: DensityToggle,
  parameters: { layout: "centered" },
};
export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {};
