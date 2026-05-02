"use client";

import { LayersIcon, MonitorIcon, MoonIcon, SunIcon } from "lucide-react";
import { useTheme } from "next-themes";
import { useEffect, useState } from "react";

import { useDensity } from "@/hooks/use-density";
import { cn } from "@/lib/utils";

export default function PreferencesPage() {
  const { theme, setTheme } = useTheme();
  const [density, setDensity] = useDensity();
  const [reducedMotion, setReducedMotion] = useState<"auto" | "always">("auto");
  const [locale, setLocale] = useState<"en-US" | "pt-BR">("en-US");

  useEffect(() => {
    const stored = localStorage.getItem("metaomix.reducedMotion") as "auto" | "always" | null;
    if (stored) setReducedMotion(stored);
    const lc = localStorage.getItem("metaomix.locale") as "en-US" | "pt-BR" | null;
    if (lc) setLocale(lc);
  }, []);

  const setMotion = (v: "auto" | "always") => {
    setReducedMotion(v);
    localStorage.setItem("metaomix.reducedMotion", v);
    document.documentElement.setAttribute("data-motion", v);
  };
  const setLocaleP = (v: "en-US" | "pt-BR") => {
    setLocale(v);
    localStorage.setItem("metaomix.locale", v);
    document.documentElement.setAttribute("lang", v);
  };

  return (
    <div className="space-y-6">
      <header className="space-y-2">
        <p className="overline">Settings</p>
        <h1 className="inline-flex items-center gap-2 text-[var(--text-3xl)] font-semibold tracking-[var(--tracking-tight)]">
          <LayersIcon className="size-7 text-[var(--fg-tertiary)]" strokeWidth={1.5} />
          Preferences
        </h1>
        <p className="max-w-2xl text-[var(--text-md)] text-[var(--fg-secondary)]">
          Look-and-feel choices stored in your browser. No telemetry.
        </p>
      </header>

      <Section title="Color theme">
        <SegmentedControl
          value={theme === "light" ? "light" : theme === "dark" ? "dark" : "system"}
          options={[
            { value: "light", label: "Light", icon: SunIcon },
            { value: "system", label: "System", icon: MonitorIcon },
            { value: "dark", label: "Dark", icon: MoonIcon },
          ]}
          onChange={(v) => setTheme(v)}
        />
      </Section>

      <Section title="Density">
        <SegmentedControl
          value={density}
          options={[
            { value: "comfortable", label: "Comfortable" },
            { value: "compact", label: "Compact" },
          ]}
          onChange={(v) => setDensity(v as "comfortable" | "compact")}
        />
      </Section>

      <Section title="Motion">
        <SegmentedControl
          value={reducedMotion}
          options={[
            { value: "auto", label: "System preference" },
            { value: "always", label: "Always reduced" },
          ]}
          onChange={(v) => setMotion(v as "auto" | "always")}
        />
      </Section>

      <Section title="Locale">
        <SegmentedControl
          value={locale}
          options={[
            { value: "en-US", label: "English" },
            { value: "pt-BR", label: "Português (BR)" },
          ]}
          onChange={(v) => setLocaleP(v as "en-US" | "pt-BR")}
        />
      </Section>
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="card-shell p-5">
      <h2 className="overline mb-3">{title}</h2>
      {children}
    </section>
  );
}

function SegmentedControl<V extends string>({
  value,
  options,
  onChange,
}: {
  value: V;
  options: { value: V; label: string; icon?: typeof SunIcon }[];
  onChange: (v: V) => void;
}) {
  return (
    <div
      role="radiogroup"
      className="inline-flex rounded-[var(--radius-md)] border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-0.5"
    >
      {options.map((o) => {
        const Icon = o.icon;
        const active = value === o.value;
        return (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => onChange(o.value)}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-[var(--radius-sm)] px-3 py-1.5 text-[var(--text-sm)] transition-colors motion-reduce:transition-none",
              active
                ? "bg-[var(--bg-default)] font-medium text-[var(--fg-primary)] shadow-[var(--shadow-sm)]"
                : "text-[var(--fg-secondary)] hover:text-[var(--fg-primary)]",
            )}
          >
            {Icon ? <Icon className="size-3.5" strokeWidth={1.75} /> : null}
            {o.label}
          </button>
        );
      })}
    </div>
  );
}
