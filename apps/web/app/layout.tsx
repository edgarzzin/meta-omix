import type { Metadata, Viewport } from "next";
import { Inter, JetBrains_Mono } from "next/font/google";
import { NuqsAdapter } from "nuqs/adapters/next/app";
import { Toaster } from "sonner";

import { CommandPaletteProvider } from "@/components/command/command-palette-provider";
import { AppShell } from "@/components/layout/app-shell";
import { ScrollRestoration } from "@/components/layout/scroll-restoration";
import { QueryProvider } from "@/components/query-provider";
import { ThemeProvider } from "@/components/theme-provider";

import "@/styles/globals.css";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

const jetbrains = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-jetbrains",
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: "METAOMIX — discover underexplored biological datasets",
    template: "%s · METAOMIX",
  },
  description:
    "Local-first AI platform that ranks public biological datasets by scientific opportunity. 100% runs on your machine.",
  applicationName: "METAOMIX",
  manifest: "/manifest.webmanifest",
  robots: { index: false, follow: false },
  icons: {
    icon: "/icons/favicon.svg",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f7f8fa" },
    { media: "(prefers-color-scheme: dark)", color: "#0a0e15" },
  ],
};

const noFlashScript = `
try {
  const stored = localStorage.getItem('metaomix.theme');
  const sys = window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  const theme = stored && stored !== 'system' ? stored : sys;
  document.documentElement.setAttribute('data-theme', theme);
  const density = localStorage.getItem('metaomix.density') || 'comfortable';
  document.documentElement.setAttribute('data-density', density);
} catch (_e) {}
`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script
          dangerouslySetInnerHTML={{ __html: noFlashScript }}
        />
      </head>
      <body className={`${inter.variable} ${jetbrains.variable} bg-bg-canvas text-fg-default`}>
        <ThemeProvider>
          <QueryProvider>
            <NuqsAdapter>
              <CommandPaletteProvider>
                <ScrollRestoration />
                <AppShell>{children}</AppShell>
                <Toaster
                  position="top-right"
                  theme="system"
                  duration={4000}
                  closeButton
                  richColors
                />
              </CommandPaletteProvider>
            </NuqsAdapter>
          </QueryProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
