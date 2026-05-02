import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { ScoreRadial } from "@/components/scientific/score-radial";

describe("<ScoreRadial>", () => {
  it("renders a numeric value when provided", () => {
    render(<ScoreRadial value={73} />);
    expect(screen.getByText("73")).toBeInTheDocument();
  });

  it("falls back to em-dash when value is null", () => {
    render(<ScoreRadial value={null} />);
    expect(screen.getByText("—")).toBeInTheDocument();
  });

  it("includes an SR-only fallback table for sub-arc data", () => {
    render(
      <ScoreRadial
        value={70}
        components={[
          { key: "sample", label: "Sample size", value: 80, weight: 0.3 },
          { key: "metadata", label: "Metadata", value: 60, weight: 0.25 },
        ]}
      />,
    );
    expect(screen.getByLabelText(/score components data/i)).toBeInTheDocument();
  });

  it("exposes an aria title with the score", () => {
    render(<ScoreRadial value={42} />);
    expect(
      screen.getByRole("img", { name: /opportunity score 42/i }),
    ).toBeInTheDocument();
  });
});
