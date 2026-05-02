"use client";

import { lazy, Suspense, useMemo } from "react";

import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

export interface VolcanoPoint {
  gene: string;
  log2FoldChange: number;
  pValue: number;
}

export interface VolcanoPlotEmbedProps {
  points: VolcanoPoint[];
  pValueThreshold?: number; // e.g. 0.05
  fcThreshold?: number; // e.g. log2(1.5) ≈ 0.585
  topN?: number;
  className?: string;
  height?: number;
}

// Plotly is ~3 MB gzipped; lazy-load so it never enters the route's main
// bundle. The dynamic import targets the official `react-plotly.js` wrapper
// which itself defers `plotly.js-dist-min` until first render.
type PlotlyComponentProps = {
  data: unknown;
  layout?: unknown;
  config?: unknown;
  useResizeHandler?: boolean;
  style?: React.CSSProperties;
};

const PlotlyLazy = lazy(async () => {
  const [factoryMod, plotlyMod] = await Promise.all([
    // @ts-expect-error — react-plotly.js has no bundled types
    import("react-plotly.js/factory").catch(() => ({ default: null })),
    // @ts-expect-error — plotly.js-dist-min has no type declarations
    import("plotly.js-dist-min").catch(() => ({ default: null })),
  ]);
  const createPlotlyComponent = (factoryMod as { default: unknown }).default as
    | ((p: unknown) => React.ComponentType<PlotlyComponentProps>)
    | null;
  const plotly = (plotlyMod as { default?: unknown }).default ?? plotlyMod;
  if (!createPlotlyComponent || !plotly) {
    const MissingPlotly: React.ComponentType<PlotlyComponentProps> = () => (
      <div className="rounded-[var(--radius-md)] border border-dashed border-[var(--border-subtle)] p-6 text-center text-[var(--text-sm)] text-[var(--fg-muted)]">
        Install <code>react-plotly.js</code> + <code>plotly.js-dist-min</code> to render the
        interactive volcano plot.
      </div>
    );
    return { default: MissingPlotly };
  }
  return { default: createPlotlyComponent(plotly) };
});

export function VolcanoPlotEmbed({
  points,
  pValueThreshold = 0.05,
  fcThreshold = 0.585,
  topN = 10,
  className,
  height = 380,
}: VolcanoPlotEmbedProps) {
  const data = useMemo(() => {
    if (!points.length) return null;
    const xs: number[] = [];
    const ys: number[] = [];
    const labels: string[] = [];
    const colors: string[] = [];
    const ranking = [...points]
      .map((p, i) => ({ ...p, score: -Math.log10(p.pValue) * Math.abs(p.log2FoldChange), idx: i }))
      .sort((a, b) => b.score - a.score)
      .slice(0, topN)
      .map((p) => p.idx);
    const topSet = new Set(ranking);
    for (let i = 0; i < points.length; i += 1) {
      const p = points[i];
      if (!p) continue;
      xs.push(p.log2FoldChange);
      ys.push(-Math.log10(Math.max(p.pValue, 1e-300)));
      labels.push(p.gene);
      const sig =
        Math.abs(p.log2FoldChange) >= fcThreshold && p.pValue <= pValueThreshold;
      const isTop = topSet.has(i);
      colors.push(
        isTop
          ? "var(--accent-default)"
          : sig
            ? "var(--ai-soft-fg)"
            : "var(--fg-subtle)",
      );
    }
    return [
      {
        type: "scattergl",
        mode: "markers",
        x: xs,
        y: ys,
        text: labels,
        marker: { size: 6, color: colors, opacity: 0.8 },
        hovertemplate:
          "<b>%{text}</b><br>log2FC: %{x:.2f}<br>-log10(p): %{y:.2f}<extra></extra>",
      },
      // Top-N annotations rendered as a separate trace for visibility.
      {
        type: "scatter",
        mode: "text",
        x: ranking.map((i) => points[i]?.log2FoldChange ?? 0),
        y: ranking.map((i) =>
          -Math.log10(Math.max(points[i]?.pValue ?? 1, 1e-300)),
        ),
        text: ranking.map((i) => points[i]?.gene ?? ""),
        textposition: "top center",
        textfont: { size: 10 },
        showlegend: false,
        hoverinfo: "skip",
      },
    ];
  }, [points, pValueThreshold, fcThreshold, topN]);

  const layout = useMemo(
    () => ({
      autosize: true,
      height,
      margin: { l: 48, r: 16, t: 24, b: 40 },
      xaxis: { title: "log2 fold change", zeroline: true },
      yaxis: { title: "-log10(p-value)" },
      shapes: [
        {
          type: "line",
          x0: -fcThreshold,
          x1: -fcThreshold,
          y0: 0,
          y1: 1,
          yref: "paper",
          line: { dash: "dash", width: 1, color: "var(--border-default)" },
        },
        {
          type: "line",
          x0: fcThreshold,
          x1: fcThreshold,
          y0: 0,
          y1: 1,
          yref: "paper",
          line: { dash: "dash", width: 1, color: "var(--border-default)" },
        },
        {
          type: "line",
          x0: 0,
          x1: 1,
          xref: "paper",
          y0: -Math.log10(pValueThreshold),
          y1: -Math.log10(pValueThreshold),
          line: { dash: "dash", width: 1, color: "var(--border-default)" },
        },
      ],
      paper_bgcolor: "transparent",
      plot_bgcolor: "transparent",
      font: { family: "var(--font-sans)", size: 11, color: "var(--fg-default)" },
      showlegend: false,
    }),
    [fcThreshold, pValueThreshold, height],
  );

  if (!points.length) {
    return (
      <div
        className={cn(
          "rounded-[var(--radius-md)] border border-dashed border-[var(--border-subtle)] p-6 text-center text-[var(--text-sm)] text-[var(--fg-muted)]",
          className,
        )}
      >
        Run a DE analysis first to populate the volcano plot.
      </div>
    );
  }

  return (
    <div className={cn("relative", className)}>
      <Suspense fallback={<Skeleton className="h-[380px] w-full" />}>
        <PlotlyLazy
          data={data ?? []}
          layout={layout}
          config={{
            displaylogo: false,
            responsive: true,
            modeBarButtonsToRemove: ["lasso2d", "select2d"],
          }}
          useResizeHandler
          style={{ width: "100%", height }}
        />
      </Suspense>
      <table className="sr-only">
        <caption>Volcano plot data — {points.length} genes</caption>
        <thead>
          <tr>
            <th>Gene</th>
            <th>log2 fold change</th>
            <th>p-value</th>
          </tr>
        </thead>
        <tbody>
          {points.map((p) => (
            <tr key={p.gene}>
              <td>{p.gene}</td>
              <td>{p.log2FoldChange.toFixed(3)}</td>
              <td>{p.pValue.toExponential(2)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
