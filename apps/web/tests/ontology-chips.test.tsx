import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { OntologyChips } from "@/components/scientific/ontology-chips";

describe("<OntologyChips>", () => {
  it("renders ontology shortname and label, with a safe external link", () => {
    render(
      <OntologyChips
        terms={[
          { ontology: "MeSH", id: "D000544", label: "Alzheimer Disease" },
        ]}
      />,
    );
    expect(screen.getByText("MeSH")).toBeInTheDocument();
    expect(screen.getByText("Alzheimer Disease")).toBeInTheDocument();
    const link = screen.getByRole("link");
    expect(link).toHaveAttribute("rel", "noopener noreferrer");
    expect(link).toHaveAttribute("target", "_blank");
  });

  it("collapses overflow into a +N more pill", () => {
    const terms = Array.from({ length: 20 }, (_, i) => ({
      ontology: "EFO",
      id: `EFO_${i}`,
      label: `term-${i}`,
    }));
    render(<OntologyChips terms={terms} max={3} />);
    expect(screen.getByText("+17 more")).toBeInTheDocument();
  });
});
