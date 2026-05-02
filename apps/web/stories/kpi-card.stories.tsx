import type { Meta, StoryObj } from "@storybook/react";
import { ActivityIcon, RadarIcon, ZapIcon } from "lucide-react";

import { KpiCard } from "@/components/scientific/kpi-card";

const meta: Meta<typeof KpiCard> = {
  title: "Scientific/KpiCard",
  component: KpiCard,
  parameters: { layout: "centered" },
  args: { label: "Total records", value: 1284, icon: RadarIcon },
};
export default meta;

type Story = StoryObj<typeof meta>;

export const Idle: Story = {};
export const Loading: Story = { args: { loading: true } };
export const WithUnit: Story = { args: { value: 42, unit: "of 64", icon: ActivityIcon } };
export const Empty: Story = { args: { value: 0, unit: "no records", icon: ZapIcon } };
export const HighDensity: Story = {
  parameters: { backgrounds: { default: "dark" } },
  decorators: [(Story) => <div data-density="compact"><Story /></div>],
};
