import { describe, expect, it, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";

import { MultiSelect, type MultiSelectOption } from "@/components/ui/multi-select";

const options: MultiSelectOption[] = [
  { value: "cancer", label: "Cancer", count: 1284 },
  { value: "diabetes", label: "Diabetes", count: 412 },
  { value: "alzheimer", label: "Alzheimer", count: 98 },
];

describe("MultiSelect", () => {
  it("shows placeholder when no value selected", () => {
    render(
      <MultiSelect options={options} value={[]} onValueChange={() => {}} placeholder="Pick disease" />,
    );
    expect(screen.getByText("Pick disease")).toBeTruthy();
  });

  it("renders chips for selected values up to maxVisibleChips with overflow", () => {
    render(
      <MultiSelect
        options={options}
        value={["cancer", "diabetes", "alzheimer"]}
        onValueChange={() => {}}
        maxVisibleChips={2}
      />,
    );
    expect(screen.getByText("Cancer")).toBeTruthy();
    expect(screen.getByText("Diabetes")).toBeTruthy();
    expect(screen.getByText("+1 more")).toBeTruthy();
  });

  it("opens popover on click and toggles values", async () => {
    const onChange = vi.fn();
    render(<MultiSelect options={options} value={[]} onValueChange={onChange} />);
    fireEvent.click(screen.getByRole("button"));
    const cancer = await screen.findByText("Cancer");
    fireEvent.click(cancer);
    expect(onChange).toHaveBeenCalledWith(["cancer"]);
  });

  it("removes a chip via the inline X without opening popover", () => {
    const onChange = vi.fn();
    render(
      <MultiSelect
        options={options}
        value={["cancer", "diabetes"]}
        onValueChange={onChange}
      />,
    );
    fireEvent.click(screen.getByLabelText("Remove Cancer"));
    expect(onChange).toHaveBeenCalledWith(["diabetes"]);
  });

  it("shows clear all when at least one selected", async () => {
    const onChange = vi.fn();
    render(
      <MultiSelect
        options={options}
        value={["cancer"]}
        onValueChange={onChange}
        ariaLabel="Disease filter"
      />,
    );
    fireEvent.click(screen.getByLabelText("Disease filter"));
    const clear = await screen.findByText(/Clear all/);
    fireEvent.click(clear);
    expect(onChange).toHaveBeenCalledWith([]);
  });
});
