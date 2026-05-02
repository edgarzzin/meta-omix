import { useState } from "react";
import type { Meta, StoryObj } from "@storybook/react";

import {
  SearchableCombobox,
  type ComboboxOption,
} from "@/components/ui/searchable-combobox";

const providers: ComboboxOption[] = [
  { value: "anthropic", label: "Anthropic", group: "Cloud" },
  { value: "openai", label: "OpenAI", group: "Cloud" },
  { value: "azure_openai", label: "Azure OpenAI", group: "Cloud" },
  { value: "bedrock", label: "AWS Bedrock", group: "Cloud" },
  { value: "groq", label: "Groq", group: "Cloud" },
  { value: "mistral", label: "Mistral", group: "Cloud" },
  { value: "gemini", label: "Google Gemini", group: "Cloud" },
  { value: "cohere", label: "Cohere", group: "Cloud" },
  { value: "ollama", label: "Ollama", group: "Local", description: "Local-first" },
];

const meta: Meta = {
  title: "UI/SearchableCombobox",
  parameters: { layout: "centered" },
};
export default meta;

type Story = StoryObj;

export const Empty: Story = {
  render: () => {
    const [v, setV] = useState<string | null>(null);
    return (
      <div className="w-72">
        <SearchableCombobox
          options={providers}
          value={v}
          onValueChange={setV}
          placeholder="Choose provider"
        />
      </div>
    );
  },
};

export const WithSelection: Story = {
  render: () => {
    const [v, setV] = useState<string | null>("anthropic");
    return (
      <div className="w-72">
        <SearchableCombobox options={providers} value={v} onValueChange={setV} />
      </div>
    );
  },
};
