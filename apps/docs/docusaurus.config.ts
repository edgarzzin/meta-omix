import type { Config } from "@docusaurus/types";
import type * as Preset from "@docusaurus/preset-classic";
import { themes } from "prism-react-renderer";

const config: Config = {
  title: "METAOMIX",
  tagline:
    "Local-first AI platform that ranks public biological datasets by scientific opportunity.",
  url: "https://docs.metaomix.org",
  baseUrl: "/",
  organizationName: "metaomix",
  projectName: "metaomix",
  trailingSlash: false,
  onBrokenLinks: "warn",
  onBrokenMarkdownLinks: "warn",
  i18n: { defaultLocale: "en", locales: ["en"] },

  themeConfig: {
    metadata: [
      {
        name: "description",
        content:
          "Documentation for METAOMIX — local-first AI platform for biological dataset discovery.",
      },
    ],
    colorMode: { defaultMode: "light", respectPrefersColorScheme: true },
    navbar: {
      title: "METAOMIX",
      logo: { alt: "METAOMIX", src: "img/logo.svg" },
      items: [
        { to: "/docs/getting-started", label: "Get started", position: "left" },
        { to: "/docs/architecture", label: "Architecture", position: "left" },
        { to: "/docs/byok", label: "BYOK", position: "left" },
        {
          href: "https://github.com/metaomix/metaomix",
          label: "GitHub",
          position: "right",
        },
      ],
    },
    footer: {
      style: "dark",
      links: [
        {
          title: "Docs",
          items: [
            { label: "Getting started", to: "/docs/getting-started" },
            { label: "Scoring", to: "/docs/scoring" },
            { label: "BYOK", to: "/docs/byok" },
          ],
        },
        {
          title: "Community",
          items: [
            { label: "GitHub", href: "https://github.com/metaomix/metaomix" },
            { label: "Discussions", href: "https://github.com/metaomix/metaomix/discussions" },
          ],
        },
      ],
      copyright: `© ${new Date().getFullYear()} METAOMIX contributors. Apache-2.0.`,
    },
    prism: {
      theme: themes.github,
      darkTheme: themes.dracula,
      additionalLanguages: ["bash", "python", "yaml", "json", "tsx", "sql"],
    },
  } satisfies Preset.ThemeConfig,

  presets: [
    [
      "classic",
      {
        docs: {
          sidebarPath: "./sidebars.ts",
          routeBasePath: "docs",
          editUrl:
            "https://github.com/metaomix/metaomix/edit/main/apps/docs/",
        },
        blog: false,
        theme: { customCss: "./src/css/custom.css" },
        sitemap: { changefreq: "weekly", priority: 0.5 },
      } satisfies Preset.Options,
    ],
  ],

  plugins: [],
};

export default config;
