import type { Meta, StoryObj } from "@storybook/react";

import { ProvenanceBadge } from "@/components/scientific/provenance-badge";

const meta: Meta<typeof ProvenanceBadge> = {
  title: "Scientific/ProvenanceBadge",
  component: ProvenanceBadge,
  args: {
    provider: "anthropic",
    model: "claude-haiku-4-5",
    generatedAt: "2026-04-30T18:14:00Z",
    promptHash: "5f3e1b2c4d6a7e8f9012345678abcdef",
    responseHash: "abcdef1234567890abcdef1234567890",
    seed: 42,
    parameters: { style: "analysis", locale: "en", temperature: 0.3 },
    promptText:
      "Summarize this dataset for a researcher considering reanalysis. Cover scientific value, underexplored angles, key limitations, and suggested next steps.",
  },
};
export default meta;

export const Default: StoryObj<typeof meta> = {};

export const Fallback: StoryObj<typeof meta> = {
  args: {
    provider: "ollama",
    model: "qwen2.5:7b",
    fallbackUsed: true,
    preferredProvider: "anthropic",
    fallbackReason: "Anthropic rate-limited the request.",
  },
};
