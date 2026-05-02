import type { Meta, StoryObj } from "@storybook/react";

import { JsonViewer } from "@/components/scientific/json-viewer";

const meta: Meta<typeof JsonViewer> = {
  title: "Scientific/JsonViewer",
  component: JsonViewer,
  parameters: { layout: "padded" },
};
export default meta;

type Story = StoryObj<typeof meta>;

export const Simple: Story = {
  args: { data: { dataset: "GSE12345", samples: 120, score: 78 } },
};

export const Nested: Story = {
  args: {
    data: {
      dataset_id: "ds-1",
      provenance: {
        provider: "ai.anthropic",
        model: "claude-opus-4-7",
        seed: 42,
        prompt_hash: "sha256:7f1a…",
        fallback_used: false,
      },
      ontology_terms: ["MONDO:0007254", "EFO:0000305"],
    },
    initiallyExpanded: true,
  },
};

export const Empty: Story = { args: { data: {} } };

export const ArrayValues: Story = {
  args: { data: [1, 2, "three", { four: 4 }] },
};

export const NullValue: Story = { args: { data: null } };
