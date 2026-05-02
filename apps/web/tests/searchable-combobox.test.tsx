import { describe, expect, it, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";

import {
  SearchableCombobox,
  type ComboboxOption,
} from "@/components/ui/searchable-combobox";

const options: ComboboxOption[] = [
  { value: "anthropic", label: "Anthropic", group: "Cloud" },
  { value: "openai", label: "OpenAI", group: "Cloud" },
  { value: "ollama", label: "Ollama (local)", group: "Local", description: "Local-first" },
];

describe("SearchableCombobox", () => {
  it("shows placeholder when no value selected", () => {
    render(
      <SearchableCombobox
        options={options}
        value={null}
        onValueChange={() => {}}
        placeholder="Choose provider"
      />,
    );
    expect(screen.getByText("Choose provider")).toBeTruthy();
  });

  it("renders the selected option label on the trigger", () => {
    render(
      <SearchableCombobox options={options} value="ollama" onValueChange={() => {}} />,
    );
    expect(screen.getByText("Ollama (local)")).toBeTruthy();
  });

  it("opens the popover and selects an option", async () => {
    const onChange = vi.fn();
    render(<SearchableCombobox options={options} value={null} onValueChange={onChange} />);
    fireEvent.click(screen.getByRole("button"));
    const item = await screen.findByText("Anthropic");
    fireEvent.click(item);
    expect(onChange).toHaveBeenCalledWith("anthropic");
  });

  it("clears the value when Backspace is pressed on the closed trigger", () => {
    const onChange = vi.fn();
    render(<SearchableCombobox options={options} value="anthropic" onValueChange={onChange} />);
    const trigger = screen.getByRole("button");
    trigger.focus();
    fireEvent.keyDown(trigger, { key: "Backspace" });
    expect(onChange).toHaveBeenCalledWith(null);
  });

  it("groups options by their group key", async () => {
    render(<SearchableCombobox options={options} value={null} onValueChange={() => {}} />);
    fireEvent.click(screen.getByRole("button"));
    expect(await screen.findByText("Cloud")).toBeTruthy();
    expect(screen.getByText("Local")).toBeTruthy();
  });
});
