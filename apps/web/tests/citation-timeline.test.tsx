import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { CitationTimeline } from "@/components/scientific/citation-timeline";

describe("<CitationTimeline>", () => {
  it("renders empty state when there is no data", () => {
    render(<CitationTimeline points={[]} />);
    expect(screen.getByText(/no citation data yet/i)).toBeInTheDocument();
  });

  it("renders an SR-only data table with cumulative counts", () => {
    render(
      <CitationTimeline
        points={[
          { year: 2020, citations: 1, kind: "original" },
          { year: 2022, citations: 3, kind: "reanalysis" },
          { year: 2024, citations: 5, kind: "reanalysis" },
        ]}
      />,
    );
    expect(screen.getAllByRole("table")).toHaveLength(1);
    expect(screen.getAllByText(/cumulative citations/i).length).toBeGreaterThan(0);
    // last cumulative row is 1 + 3 + 5 = 9
    expect(screen.getAllByText("9").length).toBeGreaterThan(0);
  });
});
