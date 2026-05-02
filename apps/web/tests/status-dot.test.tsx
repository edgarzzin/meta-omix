import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";

import { StatusDot } from "@/components/scientific/status-dot";

describe("StatusDot", () => {
  it("renders with role='status'", () => {
    render(<StatusDot tone="ok" />);
    expect(screen.getByRole("status")).toBeTruthy();
  });

  it("renders all 4 tones without crashing", () => {
    for (const tone of ["ok", "warn", "error", "off"] as const) {
      const { unmount } = render(<StatusDot tone={tone} />);
      unmount();
    }
  });

  it("supports pulse prop", () => {
    const { container } = render(<StatusDot tone="ok" pulse />);
    expect(container.firstChild).toBeTruthy();
  });

  it("uses provided custom label over the tone default", () => {
    render(<StatusDot tone="warn" label="Custom warning" />);
    expect(screen.getByLabelText("Custom warning")).toBeTruthy();
  });
});
