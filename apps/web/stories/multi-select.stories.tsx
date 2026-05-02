import { useState } from "react";
import type { Meta, StoryObj } from "@storybook/react";

import { MultiSelect, type MultiSelectOption } from "@/components/ui/multi-select";

const diseases: MultiSelectOption[] = [
  { value: "cancer", label: "Cancer", count: 1284 },
  { value: "diabetes", label: "Diabetes", count: 412 },
  { value: "alzheimer", label: "Alzheimer disease", count: 98 },
  { value: "asthma", label: "Asthma", count: 51 },
  { value: "covid", label: "COVID-19", count: 802 },
  { value: "lupus", label: "Lupus", count: 22 },
];

const meta: Meta<typeof MultiSelect> = {
  title: "UI/MultiSelect",
  component: MultiSelect,
  parameters: { layout: "centered" },
};
export default meta;

type Story = StoryObj<typeof meta>;

export const Empty: Story = {
  render: () => {
    const [v, setV] = useState<string[]>([]);
    return (
      <div className="w-80">
        <MultiSelect options={diseases} value={v} onValueChange={setV} placeholder="Diseases" />
      </div>
    );
  },
};

export const Selected: Story = {
  render: () => {
    const [v, setV] = useState<string[]>(["cancer", "diabetes"]);
    return (
      <div className="w-80">
        <MultiSelect options={diseases} value={v} onValueChange={setV} />
      </div>
    );
  },
};

export const Overflow: Story = {
  render: () => {
    const [v, setV] = useState<string[]>(["cancer", "diabetes", "alzheimer", "asthma", "covid"]);
    return (
      <div className="w-80">
        <MultiSelect options={diseases} value={v} onValueChange={setV} maxVisibleChips={2} />
      </div>
    );
  },
};
