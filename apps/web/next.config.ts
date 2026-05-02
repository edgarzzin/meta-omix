import path from "node:path";
import type { NextConfig } from "next";

// FE-GAP-080 — `@next/bundle-analyzer` only when ANALYZE=true.
// `next/dynamic` keeps Plotly, React-Flow, React-PDF, Monaco out of the
// initial chunk; running `pnpm analyze` (ANALYZE=true pnpm build) emits
// HTML reports under `.next/analyze/` to verify the entry stays < 130 KB gz.
const withBundleAnalyzer = (() => {
  if (process.env.ANALYZE === "true") {
    // Lazy require so the dependency is only resolved when ANALYZE is on.
    // eslint-disable-next-line @typescript-eslint/no-require-imports, @typescript-eslint/no-var-requires
    const mod = require("@next/bundle-analyzer") as (opts: {
      enabled: boolean;
    }) => (cfg: NextConfig) => NextConfig;
    return mod({ enabled: true });
  }
  return (cfg: NextConfig) => cfg;
})();

const config: NextConfig = {
  output: "standalone",
  outputFileTracingRoot: path.join(process.cwd(), "../../"),
  reactStrictMode: true,
  poweredByHeader: false,
  compress: true,
  // `@tanstack/react-table` v8 ships an `index.esm.js` that the Next.js
  // barrel-optimiser cannot parse without explicit transpilation. Same for
  // the dnd-kit and react-pdf families, which include ESM-only files.
  transpilePackages: [
    "@tanstack/react-table",
    "@dnd-kit/core",
    "@dnd-kit/sortable",
    "@dnd-kit/utilities",
    "@react-pdf/renderer",
  ],
  experimental: {
    optimizePackageImports: [
      "lucide-react",
      "@tanstack/react-query",
      "framer-motion",
      "recharts",
      "date-fns",
    ],
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Frame-Options", value: "DENY" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
          {
            key: "Content-Security-Policy",
            value: [
              "default-src 'self'",
              "script-src 'self' 'unsafe-inline'",
              "style-src 'self' 'unsafe-inline'",
              "img-src 'self' data: blob:",
              "font-src 'self' data:",
              "connect-src 'self' http://localhost:8000 ws://localhost:8000",
              // FE-GAP-052 — Flower is sandbox-iframed on /operations/jobs.
              // Allow framing the Flower port; `frame-ancestors 'none'` still
              // forbids anyone from framing METAOMIX itself.
              "frame-src 'self' http://localhost:5555 http://localhost:5556 http://127.0.0.1:5555 http://127.0.0.1:5556",
              "frame-ancestors 'none'",
              "base-uri 'self'",
              "form-action 'self'",
            ].join("; "),
          },
        ],
      },
    ];
  },
};

export default withBundleAnalyzer(config);
