import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";

import { JsonViewer } from "@/components/scientific/json-viewer";

describe("JsonViewer", () => {
  it("renders objects with their keys", () => {
    render(<JsonViewer data={{ name: "GSE12345", samples: 120 }} initiallyExpanded />);
    // Keys are shown with quotes; assert by approximate match.
    expect(screen.getByText(/name/)).toBeTruthy();
    expect(screen.getByText(/samples/)).toBeTruthy();
  });

  it("renders the copy button", () => {
    render(<JsonViewer data={{ a: 1 }} />);
    expect(screen.getByLabelText("Copy raw JSON")).toBeTruthy();
  });

  it("renders the search input", () => {
    render(<JsonViewer data={{ a: 1 }} />);
    expect(screen.getByLabelText(/Filter JSON/)).toBeTruthy();
  });

  it("uses provided ariaLabel on the region", () => {
    render(<JsonViewer data={[]} ariaLabel="Score breakdown JSON" />);
    expect(screen.getByLabelText("Score breakdown JSON")).toBeTruthy();
  });
});
