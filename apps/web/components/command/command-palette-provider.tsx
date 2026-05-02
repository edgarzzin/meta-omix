"use client";

import * as DialogPrimitive from "@radix-ui/react-dialog";
import { useQuery } from "@tanstack/react-query";
import {
  ActivityIcon,
  ArrowDownIcon,
  ArrowUpIcon,
  BookmarkIcon,
  CompassIcon,
  CornerDownLeftIcon,
  CpuIcon,
  DatabaseIcon,
  FileTextIcon,
  GitCompareIcon,
  HomeIcon,
  KeyRoundIcon,
  Moon,
  NotebookIcon,
  RadarIcon,
  RouteIcon,
  SearchIcon,
  ServerCogIcon,
  SettingsIcon,
  ShieldCheckIcon,
  SparklesIcon,
  Sun,
  type LucideIcon,
} from "lucide-react";
import { useTheme } from "next-themes";
import { useRouter } from "next/navigation";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";

import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
  CommandShortcut,
} from "@/components/command/command";
import { Kbd } from "@/components/ui/kbd";
import { apiClient } from "@/lib/api-client";

interface SearchResultMini {
  id: string;
  source: string;
  external_id: string;
  title: string;
  disease: string | null;
  data_type: string | null;
}

type Ctx = {
  open: () => void;
  close: () => void;
  isOpen: boolean;
};

const CommandPaletteContext = createContext<Ctx | null>(null);

export function useCommandPalette() {
  const ctx = useContext(CommandPaletteContext);
  if (!ctx) throw new Error("useCommandPalette must be used inside CommandPaletteProvider");
  return ctx;
}

export function CommandPaletteProvider({ children }: { children: ReactNode }) {
  const [isOpen, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const router = useRouter();
  const { theme, setTheme } = useTheme();

  const open = useCallback(() => setOpen(true), []);
  const close = useCallback(() => {
    setOpen(false);
    setQuery("");
  }, []);

  // Global ⌘K + ⌘, + single-key navigation
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      const isMac = typeof navigator !== "undefined" && navigator.platform.toLowerCase().includes("mac");
      const cmd = isMac ? e.metaKey : e.ctrlKey;
      const target = e.target as HTMLElement | null;
      const inField = target?.tagName === "INPUT" || target?.tagName === "TEXTAREA" || target?.isContentEditable;
      if (cmd && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen((v) => !v);
      } else if (cmd && e.key === ",") {
        e.preventDefault();
        router.push("/settings");
      } else if (!cmd && !inField && !isOpen) {
        const map: Record<string, string> = {
          "1": "/",
          o: "/opportunities",
          b: "/collections",
          r: "/reports",
          n: "/notebooks",
        };
        const dest = map[e.key.toLowerCase()];
        if (dest) {
          e.preventDefault();
          router.push(dest);
        }
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [router, isOpen]);

  const ctx = useMemo<Ctx>(() => ({ open, close, isOpen }), [open, close, isOpen]);

  const go = useCallback(
    (path: string) => {
      close();
      router.push(path);
    },
    [close, router],
  );

  // Fuzzy dataset search debounced — only when query length >= 2.
  const trimmed = query.trim();
  const datasetQuery = useQuery<{ items: SearchResultMini[] }>({
    queryKey: ["cmdk-search", trimmed],
    queryFn: () =>
      apiClient.post("/search", {
        q: trimmed,
        semantic: true,
        page: 1,
        page_size: 6,
        sort_by: "opportunity_score",
        sort_order: "desc",
      }),
    enabled: isOpen && trimmed.length >= 2,
    staleTime: 30_000,
  });

  const showDatasets = !!(datasetQuery.data && datasetQuery.data.items.length > 0);

  return (
    <CommandPaletteContext.Provider value={ctx}>
      {children}
      <DialogPrimitive.Root open={isOpen} onOpenChange={(v) => (v ? setOpen(true) : close())}>
        <DialogPrimitive.Portal>
          {/* Overlay — soft dim with blur, NO blue cast */}
          <DialogPrimitive.Overlay
            className="fixed inset-0 z-[var(--z-modal)] bg-black/60 backdrop-blur-[6px] data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0"
          />

          {/* Content — anchored to top 18% (Raycast-feel) */}
          <DialogPrimitive.Content
            aria-describedby={undefined}
            className="fixed left-1/2 top-[15%] z-[var(--z-cmdk)] w-[92vw] max-w-[640px] -translate-x-1/2 overflow-hidden rounded-[var(--radius-xl)] border border-[var(--border-default)] bg-[var(--bg-elevated)] shadow-[var(--shadow-overlay)] outline-none data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=closed]:zoom-out-[0.97] data-[state=open]:zoom-in-[0.97] data-[state=closed]:slide-out-to-top-2 data-[state=open]:slide-in-from-top-2"
          >
            <DialogPrimitive.Title className="sr-only">Command palette</DialogPrimitive.Title>
            <DialogPrimitive.Description className="sr-only">
              Search datasets, navigate the app, or run actions. Press ⌘K to toggle, esc to close.
            </DialogPrimitive.Description>

            <Command shouldFilter={false} loop>
              <CommandInput
                placeholder="Search datasets, navigate, run an action…"
                value={query}
                onValueChange={setQuery}
                autoFocus
              />

              <CommandList>
                <CommandEmpty>
                  {trimmed.length < 2 ? (
                    <>
                      <SearchIcon className="mb-1 size-5 text-[var(--fg-tertiary)]" strokeWidth={1.5} />
                      <p>Type at least 2 characters to search datasets.</p>
                      <p className="text-[var(--text-xs)] text-[var(--fg-tertiary)]">
                        Or pick a destination below.
                      </p>
                    </>
                  ) : datasetQuery.isLoading ? (
                    <p>Searching the index…</p>
                  ) : (
                    <>
                      <p>No matches for “{trimmed}”.</p>
                      <p className="text-[var(--text-xs)] text-[var(--fg-tertiary)]">
                        Try a disease, organism, accession, or PMID.
                      </p>
                    </>
                  )}
                </CommandEmpty>

                {/* Dataset results */}
                {showDatasets ? (
                  <>
                    <CommandGroup heading="Datasets">
                      {datasetQuery.data!.items.map((d) => (
                        <CommandItem
                          key={d.id}
                          value={`ds-${d.id}-${d.title}`}
                          onSelect={() => go(`/dataset/${d.id}`)}
                          className="!h-auto !py-2"
                        >
                          <DatabaseIcon strokeWidth={1.75} />
                          <div className="min-w-0 flex-1">
                            <div className="truncate text-[var(--text-sm)] font-medium leading-tight">
                              {d.title}
                            </div>
                            <div className="mt-0.5 truncate text-[var(--text-2xs)] text-[var(--fg-tertiary)]">
                              <span className="accession">
                                {d.source}:{d.external_id}
                              </span>
                              {d.disease ? <span> · {d.disease}</span> : null}
                              {d.data_type ? <span> · {d.data_type}</span> : null}
                            </div>
                          </div>
                          <CommandShortcut>
                            <CornerDownLeftIcon className="size-3" strokeWidth={1.75} />
                          </CommandShortcut>
                        </CommandItem>
                      ))}
                    </CommandGroup>
                    <CommandSeparator />
                  </>
                ) : null}

                {/* Navigation */}
                <CommandGroup heading="Navigate">
                  {NAV_ENTRIES.map((n) => {
                    const Icon = n.icon;
                    return (
                      <CommandItem
                        key={n.path}
                        value={`nav-${n.path}-${n.label}`}
                        onSelect={() => go(n.path)}
                      >
                        <Icon strokeWidth={1.75} />
                        <span className="truncate">{n.label}</span>
                        {n.shortcut ? (
                          <CommandShortcut>
                            <Kbd>⌘</Kbd>
                            <Kbd>{n.shortcut}</Kbd>
                          </CommandShortcut>
                        ) : (
                          <CommandShortcut>
                            <CornerDownLeftIcon className="size-3" strokeWidth={1.75} />
                          </CommandShortcut>
                        )}
                      </CommandItem>
                    );
                  })}
                </CommandGroup>

                <CommandSeparator />

                {/* Actions */}
                <CommandGroup heading="Actions">
                  <CommandItem
                    value="action-ingest-geo"
                    onSelect={() =>
                      go(
                        `/operations/ingestion?source=GEO&term=${encodeURIComponent(
                          trimmed || "alzheimer",
                        )}`,
                      )
                    }
                  >
                    <DatabaseIcon strokeWidth={1.75} />
                    <span className="truncate">
                      Ingest from GEO {trimmed ? <span className="text-[var(--fg-tertiary)]">“{trimmed}”</span> : "…"}
                    </span>
                    <CommandShortcut>
                      <CornerDownLeftIcon className="size-3" strokeWidth={1.75} />
                    </CommandShortcut>
                  </CommandItem>
                  <CommandItem
                    value="action-ingest-sra"
                    onSelect={() => go("/operations/ingestion?source=SRA")}
                  >
                    <DatabaseIcon strokeWidth={1.75} />
                    <span>Ingest from SRA…</span>
                  </CommandItem>
                  <CommandItem value="action-compare" onSelect={() => go("/compare")}>
                    <GitCompareIcon strokeWidth={1.75} />
                    <span>Compare datasets</span>
                  </CommandItem>
                  <CommandItem
                    value="theme-toggle"
                    onSelect={() => setTheme(theme === "dark" ? "light" : "dark")}
                  >
                    {theme === "dark" ? (
                      <Sun strokeWidth={1.75} />
                    ) : (
                      <Moon strokeWidth={1.75} />
                    )}
                    <span>Toggle theme</span>
                  </CommandItem>
                  <CommandItem value="settings-open" onSelect={() => go("/settings")}>
                    <SettingsIcon strokeWidth={1.75} />
                    <span>Open settings</span>
                    <CommandShortcut>
                      <Kbd>⌘</Kbd>
                      <Kbd>,</Kbd>
                    </CommandShortcut>
                  </CommandItem>
                </CommandGroup>
              </CommandList>

              {/* Footer hint bar — Raycast/Linear */}
              <FooterBar
                resultCount={
                  showDatasets ? datasetQuery.data!.items.length + NAV_ENTRIES.length : NAV_ENTRIES.length
                }
              />
            </Command>
          </DialogPrimitive.Content>
        </DialogPrimitive.Portal>
      </DialogPrimitive.Root>
    </CommandPaletteContext.Provider>
  );
}

function FooterBar({ resultCount }: { resultCount: number }) {
  return (
    <footer
      aria-hidden
      className="flex items-center justify-between gap-3 border-t border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-4 py-2 text-[var(--text-2xs)] text-[var(--fg-tertiary)]"
    >
      <div className="inline-flex items-center gap-1.5">
        <span className="grid size-4 place-items-center rounded-[var(--radius-xs)] bg-[var(--bg-default)] text-[var(--accent-default)]">
          <CompassIcon className="size-2.5" strokeWidth={2} />
        </span>
        <span>METAOMIX</span>
      </div>
      <div className="inline-flex items-center gap-3 num">
        <FooterHint icon={<ArrowUpIcon className="size-3" strokeWidth={2} />} label="up" />
        <FooterHint icon={<ArrowDownIcon className="size-3" strokeWidth={2} />} label="down" />
        <FooterHint
          icon={<CornerDownLeftIcon className="size-3" strokeWidth={2} />}
          label="select"
        />
        <FooterHint label="esc" wrap>
          close
        </FooterHint>
        <span className="hidden sm:inline">{resultCount} results</span>
      </div>
    </footer>
  );
}

function FooterHint({
  icon,
  label,
  children,
  wrap,
}: {
  icon?: ReactNode;
  label: string;
  children?: ReactNode;
  wrap?: boolean;
}) {
  return (
    <span className="inline-flex items-center gap-1">
      <span className="grid size-4 place-items-center rounded-[var(--radius-xs)] border border-[var(--border-subtle)] bg-[var(--bg-default)] text-[var(--fg-secondary)]">
        {icon ?? <span className="text-[10px]">{wrap ? label : ""}</span>}
      </span>
      {children ?? <span className="lowercase">{label}</span>}
    </span>
  );
}

const NAV_ENTRIES: { path: string; label: string; icon: LucideIcon; shortcut?: string }[] = [
  { path: "/", label: "Home", icon: HomeIcon, shortcut: "1" },
  { path: "/search", label: "Search", icon: SearchIcon, shortcut: "K" },
  { path: "/opportunities", label: "Opportunities", icon: SparklesIcon, shortcut: "O" },
  { path: "/sources", label: "Sources", icon: RadarIcon },
  { path: "/collections", label: "Collections", icon: BookmarkIcon, shortcut: "B" },
  { path: "/compare", label: "Compare", icon: GitCompareIcon },
  { path: "/reports", label: "Reports", icon: FileTextIcon, shortcut: "R" },
  { path: "/notebooks", label: "Notebooks", icon: NotebookIcon, shortcut: "N" },
  { path: "/pipelines", label: "Pipelines", icon: RouteIcon },
  { path: "/operations", label: "Operations overview", icon: ActivityIcon },
  { path: "/operations/ingestion", label: "Operations · Ingestion", icon: DatabaseIcon },
  { path: "/operations/ai", label: "Operations · AI providers", icon: CpuIcon },
  { path: "/operations/audit", label: "Operations · Audit log", icon: ShieldCheckIcon },
  { path: "/settings/providers", label: "Settings · BYOK providers", icon: KeyRoundIcon },
  { path: "/settings/storage", label: "Settings · Storage", icon: ServerCogIcon },
  { path: "/settings/security", label: "Settings · Security", icon: ShieldCheckIcon },
];
