"use client";

import "reactflow/dist/style.css";

import { type ReactElement, useMemo, useState } from "react";
import ReactFlow, {
  Background,
  Controls,
  MiniMap,
  type Edge,
  type Node,
  type NodeMouseHandler,
} from "reactflow";

import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import type { SnakemakeGraph, SnakemakeRule } from "@/lib/snakefile-parser";
import { cn } from "@/lib/utils";

interface Props {
  graph: SnakemakeGraph;
  positions: { id: string; x: number; y: number }[];
  kind: string;
  className?: string;
}

export default function DagViewerImpl({ graph, positions, kind, className }: Props): ReactElement {
  const positionMap = useMemo(
    () => new Map(positions.map((p) => [p.id, { x: p.x, y: p.y }])),
    [positions],
  );

  const [activeRule, setActiveRule] = useState<SnakemakeRule | null>(null);

  const nodes: Node[] = useMemo(
    () =>
      graph.nodes.map((n) => ({
        id: n.id,
        type: "default",
        data: { label: n.label, rule: n.rule },
        position: positionMap.get(n.id) ?? { x: 0, y: 0 },
        className: "rf-rule-node",
        style: {
          background: "var(--bg-elevated)",
          color: "var(--fg-default)",
          border: "1px solid var(--border-subtle)",
          borderRadius: "var(--radius-md)",
          padding: "8px 12px",
          fontFamily: "var(--font-sans)",
          fontSize: "var(--text-xs)",
          minWidth: 140,
          textAlign: "center" as const,
        },
      })),
    [graph.nodes, positionMap],
  );

  const edges: Edge[] = useMemo(
    () =>
      graph.edges.map((e) => ({
        id: e.id,
        source: e.source,
        target: e.target,
        type: "smoothstep",
        animated: false,
        label: e.via.split("/").pop() ?? e.via,
        style: { stroke: "var(--border-default)" },
        labelStyle: {
          fill: "var(--fg-tertiary)",
          fontFamily: "var(--font-mono)",
          fontSize: "10px",
        },
      })),
    [graph.edges],
  );

  const onNodeClick: NodeMouseHandler = (_event, node) => {
    const rule = (node.data as { rule: SnakemakeRule }).rule;
    setActiveRule((cur) => (cur?.name === rule.name ? null : rule));
  };

  return (
    <div className={cn("relative", className)} style={{ height: 480 }}>
      <ReactFlow
        nodes={nodes}
        edges={edges}
        fitView
        proOptions={{ hideAttribution: true }}
        onNodeClick={onNodeClick}
        nodesDraggable={false}
      >
        <Background gap={16} size={1} color="var(--border-subtle)" />
        <MiniMap
          pannable
          zoomable
          ariaLabel={`Mini-map for ${kind} pipeline`}
          maskColor="rgba(0,0,0,0.10)"
          nodeColor="var(--accent-default)"
          style={{
            background: "var(--bg-default)",
            border: "1px solid var(--border-subtle)",
          }}
        />
        <Controls
          showInteractive={false}
          style={{
            background: "var(--bg-default)",
            border: "1px solid var(--border-subtle)",
            borderRadius: "var(--radius-md)",
          }}
        />
      </ReactFlow>

      {activeRule ? <RulePopover rule={activeRule} onClose={() => setActiveRule(null)} /> : null}
    </div>
  );
}

function RulePopover({
  rule,
  onClose,
}: {
  rule: SnakemakeRule;
  onClose: () => void;
}) {
  return (
    <Popover open onOpenChange={(o) => !o && onClose()}>
      <PopoverTrigger asChild>
        <span className="absolute top-3 right-3" />
      </PopoverTrigger>
      <PopoverContent
        align="end"
        className="max-h-[400px] w-80 overflow-auto p-3 text-[var(--text-xs)]"
      >
        <h4 className="font-mono font-semibold text-[var(--text-sm)]">{rule.name}</h4>
        <dl className="mt-2 space-y-1.5">
          {rule.inputs.length > 0 ? (
            <div>
              <dt className="overline">Inputs ({rule.inputs.length})</dt>
              <dd>
                <ul className="list-disc pl-4">
                  {rule.inputs.map((i) => (
                    <li key={i} className="break-all font-mono text-[var(--fg-muted)]">
                      {i}
                    </li>
                  ))}
                </ul>
              </dd>
            </div>
          ) : null}
          {rule.outputs.length > 0 ? (
            <div>
              <dt className="overline">Outputs ({rule.outputs.length})</dt>
              <dd>
                <ul className="list-disc pl-4">
                  {rule.outputs.map((o) => (
                    <li key={o} className="break-all font-mono text-[var(--fg-muted)]">
                      {o}
                    </li>
                  ))}
                </ul>
              </dd>
            </div>
          ) : null}
          {rule.conda ? (
            <div>
              <dt className="overline">Conda env</dt>
              <dd className="font-mono">{rule.conda}</dd>
            </div>
          ) : null}
          {rule.threads != null ? (
            <div>
              <dt className="overline">Threads</dt>
              <dd className="tabular-nums">{rule.threads}</dd>
            </div>
          ) : null}
          {rule.shell ? (
            <div>
              <dt className="overline">Shell</dt>
              <dd>
                <pre className="whitespace-pre-wrap break-all rounded-[var(--radius-sm)] bg-[var(--bg-subtle)] p-2 font-mono text-[var(--text-2xs)]">
                  {rule.shell.length > 320 ? `${rule.shell.slice(0, 320)}…` : rule.shell}
                </pre>
              </dd>
            </div>
          ) : null}
        </dl>
      </PopoverContent>
    </Popover>
  );
}
