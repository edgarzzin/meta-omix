/**
 * MetricCard story alias — the codebase uses `KpiCard` as the primary metric
 * primitive (see `kpi-card.stories.tsx`). This file exists to surface the
 * same component under the alternative name from the directive.
 */
import type { Meta, StoryObj } from "@storybook/react";
import { ZapIcon } from "lucide-react";

import { KpiCard } from "@/components/scientific/kpi-card";

const meta: Meta<typeof KpiCard> = {
  title: "Scientific/MetricCard (alias of KpiCard)",
  component: KpiCard,
  parameters: { layout: "centered" },
};
export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {
  args: { label: "Embeddings", value: 982, unit: "papers", icon: ZapIcon },
};
