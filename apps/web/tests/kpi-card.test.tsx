import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { ZapIcon } from "lucide-react";

import { KpiCard } from "@/components/scientific/kpi-card";

describe("KpiCard", () => {
  it("renders label and value", () => {
    render(<KpiCard label="Total" value={42} icon={ZapIcon} />);
    expect(screen.getByText("Total")).toBeTruthy();
    expect(screen.getByText("42")).toBeTruthy();
  });

  it("renders unit", () => {
    render(<KpiCard label="Active" value={5} unit="of 10" icon={ZapIcon} />);
    expect(screen.getByText("of 10")).toBeTruthy();
  });

  it("renders skeleton placeholder in loading state", () => {
    const { container } = render(<KpiCard label="Total" value={42} loading icon={ZapIcon} />);
    expect(container.querySelector(".skeleton")).toBeTruthy();
  });

  it("accepts string value", () => {
    render(<KpiCard label="Coverage" value="93%" icon={ZapIcon} />);
    expect(screen.getByText("93%")).toBeTruthy();
  });
});
