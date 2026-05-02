import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";

import { MarkdownContent } from "@/components/scientific/markdown-content";

describe("MarkdownContent", () => {
  it("renders headings", () => {
    render(<MarkdownContent source="# Hello\n\nworld" />);
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Hello");
  });

  it("renders inline code", () => {
    render(<MarkdownContent source="A `snippet` here." />);
    expect(screen.getByText("snippet")).toBeTruthy();
  });

  it("handles empty source", () => {
    const { container } = render(<MarkdownContent source="" />);
    expect(container.firstChild).toBeTruthy();
  });
});
