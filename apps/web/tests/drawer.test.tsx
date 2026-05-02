import { describe, expect, it } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";

import {
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerHeader,
  DrawerTitle,
  DrawerTrigger,
} from "@/components/ui/drawer";

function Harness({ side }: { side?: "left" | "right" | "top" | "bottom" }) {
  return (
    <Drawer>
      <DrawerTrigger>Open</DrawerTrigger>
      <DrawerContent side={side}>
        <DrawerHeader>
          <DrawerTitle>Filters</DrawerTitle>
          <DrawerDescription>Refine the dataset list</DrawerDescription>
        </DrawerHeader>
        <p>Body</p>
      </DrawerContent>
    </Drawer>
  );
}

describe("Drawer", () => {
  it("opens on trigger click and shows title + description", () => {
    render(<Harness />);
    expect(screen.queryByText("Filters")).toBeNull();
    fireEvent.click(screen.getByText("Open"));
    expect(screen.getByText("Filters")).toBeTruthy();
    expect(screen.getByText("Refine the dataset list")).toBeTruthy();
    expect(screen.getByText("Body")).toBeTruthy();
  });

  it("renders close button labeled accessibly", () => {
    render(<Harness />);
    fireEvent.click(screen.getByText("Open"));
    expect(screen.getByText("Close drawer")).toBeTruthy();
  });

  it("supports all 4 sides", () => {
    for (const side of ["left", "right", "top", "bottom"] as const) {
      const { unmount } = render(<Harness side={side} />);
      fireEvent.click(screen.getByText("Open"));
      expect(screen.getByText("Filters")).toBeTruthy();
      unmount();
    }
  });
});
