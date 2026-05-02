import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";

import { Sparkline } from "@/components/scientific/sparkline";

describe("Sparkline", () => {
  it("renders an SVG with a polyline path for non-empty values", () => {
    const { container } = render(<Sparkline values={[1, 4, 2, 5, 7, 3]} />);
    const svg = container.querySelector("svg");
    expect(svg).toBeTruthy();
    const path = container.querySelector("path");
    expect(path).toBeTruthy();
  });

  it("renders dashed fallback for empty values", () => {
    const { container } = render(<Sparkline values={[]} ariaLabel="Empty" />);
    expect(container.querySelector("line[stroke-dasharray]")).toBeTruthy();
    expect(screen.getByLabelText("Empty")).toBeTruthy();
  });

  it("renders flat line when all values equal", () => {
    const { container } = render(<Sparkline values={[5, 5, 5, 5, 5]} />);
    expect(container.querySelector("svg")).toBeTruthy();
  });

  it("respects width and height props", () => {
    const { container } = render(<Sparkline values={[1, 2, 3]} width={200} height={40} />);
    const svg = container.querySelector("svg");
    expect(svg?.getAttribute("viewBox")).toContain("200");
  });
});
