import { getStoryContext, type TestRunnerConfig } from "@storybook/test-runner";
import { checkA11y, configureAxe, injectAxe } from "axe-playwright";

/**
 * axe-core CI runner — boots Storybook, navigates to each story, runs axe.
 * Configured per FE-A11Y-020 to fail on violations (severity ≥ moderate).
 */
const config: TestRunnerConfig = {
  async preVisit(page) {
    await injectAxe(page);
  },
  async postVisit(page, context) {
    const ctx = await getStoryContext(page, context);
    const skip = ctx.parameters?.a11y?.skip;
    if (skip) return;
    await configureAxe(page, {
      rules: [
        { id: "color-contrast", enabled: true },
        { id: "image-alt", enabled: true },
        { id: "label", enabled: true },
      ],
    });
    await checkA11y(page, "#storybook-root", {
      detailedReport: true,
      detailedReportOptions: { html: true },
      axeOptions: {
        runOnly: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"],
      },
    });
  },
};

export default config;
