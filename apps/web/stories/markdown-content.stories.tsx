import type { Meta, StoryObj } from "@storybook/react";

import { MarkdownContent } from "@/components/scientific/markdown-content";

const meta: Meta<typeof MarkdownContent> = {
  title: "Scientific/MarkdownContent",
  component: MarkdownContent,
  parameters: { layout: "padded" },
};
export default meta;

type Story = StoryObj<typeof meta>;

export const Heading: Story = {
  args: {
    source: "# Section\n\nA paragraph with **bold** and _italic_ text and a `code` token.",
  },
};

export const CodeBlock: Story = {
  args: {
    source:
      "```python\nimport scanpy as sc\nadata = sc.read_h5ad('data.h5ad')\nsc.pp.normalize_total(adata)\n```",
  },
};

export const Math: Story = {
  args: {
    source: "Inline math: $E = mc^2$.\n\nDisplay math: $$\\hat{y} = \\sigma(W x + b)$$",
  },
};

export const Table: Story = {
  args: {
    source:
      "| field | weight |\n|---|---|\n| sample | 0.30 |\n| metadata | 0.25 |\n| underexploration | 0.20 |",
  },
};

export const Empty: Story = { args: { source: "" } };
