import type { Meta, StoryObj } from "@storybook/react";

import { Button } from "@/components/ui/button";
import {
  Drawer,
  DrawerClose,
  DrawerContent,
  DrawerDescription,
  DrawerFooter,
  DrawerHeader,
  DrawerTitle,
  DrawerTrigger,
} from "@/components/ui/drawer";

const meta: Meta<typeof Drawer> = {
  title: "UI/Drawer",
  component: Drawer,
  parameters: { layout: "centered" },
};
export default meta;

type Story = StoryObj<typeof meta>;

const renderDrawer = (side: "right" | "left" | "top" | "bottom" = "right") => (
  <Drawer>
    <DrawerTrigger asChild>
      <Button variant="secondary">Open {side} drawer</Button>
    </DrawerTrigger>
    <DrawerContent side={side}>
      <DrawerHeader>
        <DrawerTitle>Filters</DrawerTitle>
        <DrawerDescription>Refine the dataset list with extra criteria.</DrawerDescription>
      </DrawerHeader>
      <div className="flex flex-col gap-3 text-[var(--text-sm)] text-[var(--fg-secondary)]">
        <p>Filter content goes here. Forms, lists, anything.</p>
      </div>
      <DrawerFooter>
        <DrawerClose asChild>
          <Button variant="ghost">Cancel</Button>
        </DrawerClose>
        <Button>Apply</Button>
      </DrawerFooter>
    </DrawerContent>
  </Drawer>
);

export const Right: Story = { render: () => renderDrawer("right") };
export const Left: Story = { render: () => renderDrawer("left") };
export const Top: Story = { render: () => renderDrawer("top") };
export const Bottom: Story = { render: () => renderDrawer("bottom") };
