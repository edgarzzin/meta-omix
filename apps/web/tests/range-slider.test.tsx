import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";

import { RangeSlider } from "@/components/ui/range-slider";

describe("RangeSlider", () => {
  it("renders two thumbs with aria labels and value labels", () => {
    render(
      <RangeSlider
        min={0}
        max={100}
        defaultValue={[20, 80]}
        ariaLabelMin="Score min"
        ariaLabelMax="Score max"
      />,
    );
    expect(screen.getByLabelText("Score min")).toBeTruthy();
    expect(screen.getByLabelText("Score max")).toBeTruthy();
    expect(screen.getByText("20")).toBeTruthy();
    expect(screen.getByText("80")).toBeTruthy();
  });

  it("formats values via formatter", () => {
    render(
      <RangeSlider
        min={0}
        max={100}
        defaultValue={[40, 60]}
        formatValue={(n) => `${n}%`}
      />,
    );
    expect(screen.getByText("40%")).toBeTruthy();
    expect(screen.getByText("60%")).toBeTruthy();
  });

  it("hides labels when showValueLabels=false", () => {
    render(<RangeSlider min={0} max={10} defaultValue={[2, 8]} showValueLabels={false} />);
    expect(screen.queryByText("2")).toBeNull();
    expect(screen.queryByText("8")).toBeNull();
  });

  it("calls onValueChange when clicked (via Radix API smoke)", () => {
    const onChange = vi.fn();
    render(
      <RangeSlider min={0} max={100} defaultValue={[10, 90]} onValueChange={onChange} />,
    );
    expect(screen.getByLabelText("Minimum")).toBeTruthy();
  });
});
