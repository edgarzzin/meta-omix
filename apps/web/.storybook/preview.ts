import type { Preview } from "@storybook/react";

import "../styles/globals.css";

const preview: Preview = {
  parameters: {
    controls: { matchers: { color: /(background|color)$/i } },
    backgrounds: {
      default: "light",
      values: [
        { name: "light", value: "#f7f8fa" },
        { name: "dark", value: "#0a0e15" },
      ],
    },
    a11y: {
      element: "#storybook-root",
      manual: false,
      config: {
        rules: [
          { id: "color-contrast", enabled: true },
          { id: "label", enabled: true },
          { id: "image-alt", enabled: true },
        ],
      },
    },
    options: {
      storySort: {
        order: ["Scientific", "UI", "Layout"],
      },
    },
  },
};

export default preview;
