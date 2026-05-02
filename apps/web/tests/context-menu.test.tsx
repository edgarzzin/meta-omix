import { describe, expect, it } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";

import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuLabel,
  ContextMenuSeparator,
  ContextMenuTrigger,
} from "@/components/ui/context-menu";

describe("ContextMenu", () => {
  it("opens on contextmenu event and renders items", () => {
    render(
      <ContextMenu>
        <ContextMenuTrigger>Row</ContextMenuTrigger>
        <ContextMenuContent>
          <ContextMenuLabel>Actions</ContextMenuLabel>
          <ContextMenuItem>Save to collection</ContextMenuItem>
          <ContextMenuSeparator />
          <ContextMenuItem>Compare</ContextMenuItem>
        </ContextMenuContent>
      </ContextMenu>,
    );
    const row = screen.getByText("Row");
    fireEvent.contextMenu(row);
    expect(screen.getByText("Actions")).toBeTruthy();
    expect(screen.getByText("Save to collection")).toBeTruthy();
    expect(screen.getByText("Compare")).toBeTruthy();
  });
});
