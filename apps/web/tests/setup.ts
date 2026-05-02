import "@testing-library/jest-dom/vitest";

// FE-GAP-032 — force `prefers-reduced-motion` to true in tests so framer-motion's
// count-up animations resolve to their final value synchronously and assertions
// against rendered numbers stay deterministic.
if (typeof window !== "undefined") {
  window.matchMedia = (query: string) =>
    ({
      matches: query.includes("prefers-reduced-motion"),
      media: query,
      onchange: null,
      addEventListener: () => {},
      removeEventListener: () => {},
      addListener: () => {},
      removeListener: () => {},
      dispatchEvent: () => false,
    }) as MediaQueryList;
}
