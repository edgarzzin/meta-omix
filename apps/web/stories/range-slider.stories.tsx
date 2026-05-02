import { useState } from "react";
import type { Meta, StoryObj } from "@storybook/react";

import { RangeSlider } from "@/components/ui/range-slider";

const meta: Meta<typeof RangeSlider> = {
  title: "UI/RangeSlider",
  component: RangeSlider,
  parameters: { layout: "centered" },
};
export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {
  render: () => {
    const [v, setV] = useState<[number, number]>([20, 80]);
    return (
      <div className="w-80">
        <RangeSlider min={0} max={100} value={v} onValueChange={(n) => setV([n[0], n[1]])} />
      </div>
    );
  },
};

export const Year: Story = {
  render: () => {
    const [v, setV] = useState<[number, number]>([2010, 2024]);
    return (
      <div className="w-80">
        <RangeSlider
          min={1990}
          max={2026}
          step={1}
          value={v}
          onValueChange={(n) => setV([n[0], n[1]])}
          formatValue={(n) => String(n)}
          ariaLabelMin="Earliest year"
          ariaLabelMax="Latest year"
        />
      </div>
    );
  },
};

export const Score: Story = {
  render: () => {
    const [v, setV] = useState<[number, number]>([60, 100]);
    return (
      <div className="w-80">
        <RangeSlider
          min={0}
          max={100}
          step={1}
          value={v}
          onValueChange={(n) => setV([n[0], n[1]])}
          formatValue={(n) => `${n}`}
          ariaLabelMin="Score min"
          ariaLabelMax="Score max"
        />
      </div>
    );
  },
};
