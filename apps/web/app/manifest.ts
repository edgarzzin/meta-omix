import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "METAOMIX",
    short_name: "METAOMIX",
    description:
      "Local-first AI platform to discover underexplored biological datasets.",
    start_url: "/",
    display: "standalone",
    background_color: "#0a0e15",
    theme_color: "#1d7387",
    icons: [
      {
        src: "/icons/favicon.svg",
        sizes: "any",
        type: "image/svg+xml",
        purpose: "any",
      },
    ],
  };
}
