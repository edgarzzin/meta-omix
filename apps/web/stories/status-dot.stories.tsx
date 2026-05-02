import type { Meta, StoryObj } from "@storybook/react";

import { StatusDot } from "@/components/scientific/status-dot";

const meta: Meta<typeof StatusDot> = {
  title: "Scientific/StatusDot",
  component: StatusDot,
  parameters: { layout: "centered" },
};
export default meta;

type Story = StoryObj<typeof meta>;

export const Ok: Story = { args: { tone: "ok" } };
export const Warn: Story = { args: { tone: "warn" } };
export const Down: Story = { args: { tone: "error" } };
export const Off: Story = { args: { tone: "off" } };
export const Pulse: Story = { args: { tone: "ok", pulse: true } };
