"use client";

import "reactflow/dist/style.css";

import { useMemo } from "react";
import ReactFlow, { Background, Controls, MiniMap, type Edge, type Node } from "reactflow";

import type { DatasetNode, PaperNode } from "./paper-graph";

interface Props {
  dataset: DatasetNode;
  papers: PaperNode[];
}

const RELATION_COLOR: Record<PaperNode["relation"], string> = {
  generated: "var(--accent-default)",
  reused: "var(--score-mid)",
  mentions: "var(--fg-subtle)",
};

export default function PaperGraphImpl({ dataset, papers }: Props) {
  const nodes: Node[] = useMemo(() => {
    const radius = 220;
    const cx = 0;
    const cy = 0;
    const center: Node = {
      id: `dataset:${dataset.id}`,
      data: { label: dataset.label },
      position: { x: cx, y: cy },
      type: "default",
      style: {
        background: "var(--accent-default)",
        color: "var(--fg-on-accent)",
        border: "2px solid var(--accent-pressed)",
        borderRadius: "50%",
        width: 84,
        height: 84,
        fontSize: 11,
        fontWeight: 600,
        textAlign: "center",
        padding: 8,
      },
    };
    const out: Node[] = [center];
    papers.forEach((p, idx) => {
      const angle = (idx / Math.max(1, papers.length)) * 2 * Math.PI - Math.PI / 2;
      const size = Math.max(20, Math.min(48, 20 + Math.sqrt(p.citations) * 2.2));
      out.push({
        id: `paper:${p.id}`,
        data: {
          label: p.pmid,
          paper: p,
          tooltip: `${p.title} (${p.year ?? "?"}) · ${p.citations} citations · ${p.relation}`,
        },
        position: { x: cx + radius * Math.cos(angle), y: cy + radius * Math.sin(angle) },
        type: "default",
        style: {
          background: "var(--bg-elevated)",
          color: "var(--fg-default)",
          border: `2px solid ${RELATION_COLOR[p.relation]}`,
          borderRadius: "50%",
          width: size,
          height: size,
          fontSize: 9,
          fontFamily: "var(--font-mono)",
          textAlign: "center",
          padding: 0,
        },
      });
    });
    return out;
  }, [dataset, papers]);

  const edges: Edge[] = useMemo(
    () =>
      papers.map((p) => ({
        id: `e:${dataset.id}:${p.id}`,
        source: `dataset:${dataset.id}`,
        target: `paper:${p.id}`,
        animated: false,
        type: "default",
        style: { stroke: RELATION_COLOR[p.relation], strokeWidth: 1.5 },
      })),
    [dataset.id, papers],
  );

  if (papers.length === 0) {
    return (
      <div className="grid h-[420px] place-items-center text-[var(--fg-muted)] text-[var(--text-sm)]">
        No papers match the current filters.
      </div>
    );
  }

  return (
    <div style={{ height: 420 }}>
      <ReactFlow
        nodes={nodes}
        edges={edges}
        fitView
        proOptions={{ hideAttribution: true }}
        nodesDraggable={false}
      >
        <Background gap={16} size={1} color="var(--border-subtle)" />
        <MiniMap
          pannable
          zoomable
          maskColor="rgba(0,0,0,0.10)"
          nodeColor={(n) => {
            const paper = (n.data as { paper?: PaperNode }).paper;
            return paper ? RELATION_COLOR[paper.relation] : "var(--accent-default)";
          }}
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
    </div>
  );
}
