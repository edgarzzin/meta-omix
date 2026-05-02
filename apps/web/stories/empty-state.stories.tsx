import { NotebookIcon } from "lucide-react";
import type { Meta, StoryObj } from "@storybook/react";

import { EmptyState } from "@/components/ui/empty-state";
import { Button } from "@/components/ui/button";

const meta: Meta<typeof EmptyState> = {
  title: "UI/EmptyState",
  component: EmptyState,
  parameters: { layout: "padded" },
};
export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {
  args: {
    title: "No collections yet",
    description: "Save datasets from search to build a curated list.",
  },
};

export const WithIllustration: Story = {
  args: {
    illustration: <NotebookIcon className="size-10" aria-hidden />,
    title: "No notebooks",
    description: "Generate a starter notebook from any dataset.",
  },
};

export const WithActions: Story = {
  args: {
    title: "Storage backend not configured",
    description: "Pick a backend in Settings → Storage to begin caching artefacts.",
    actions: <Button>Configure storage</Button>,
  },
};
