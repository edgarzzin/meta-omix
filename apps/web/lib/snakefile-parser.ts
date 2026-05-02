/**
 * Snakefile parser — FE-GAP-040.
 *
 * Extracts rules + their `input:` / `output:` declarations from a Snakemake
 * `Snakefile` and returns nodes/edges suitable for React Flow rendering.
 *
 * The parser is intentionally lightweight: Snakemake DSL is a Python superset,
 * so a full parser would need a Python tokenizer. We instead recognise the
 * canonical block structure (`rule <name>:` followed by indented sections),
 * which matches every pipeline shipped under `pipelines/snakemake/`.
 *
 * Inputs / outputs are normalised to a list of file path templates. Rule
 * dependencies are inferred by matching output paths of one rule against
 * input paths of another.
 */

export interface SnakemakeRule {
  name: string;
  inputs: string[];
  outputs: string[];
  conda?: string | null;
  threads?: number | null;
  shell?: string | null;
  /** 1-based line number of the `rule X:` declaration. */
  line: number;
}

export interface SnakemakeNode {
  id: string;
  label: string;
  rule: SnakemakeRule;
}

export interface SnakemakeEdge {
  id: string;
  source: string;
  target: string;
  /** The output→input file template that established this dependency. */
  via: string;
}

export interface SnakemakeGraph {
  nodes: SnakemakeNode[];
  edges: SnakemakeEdge[];
}

const RULE_HEADING = /^rule\s+([A-Za-z_][A-Za-z0-9_]*)\s*:\s*$/;
const SECTION_HEADING = /^\s+(input|output|conda|threads|shell|script|run|wrapper|log|params|resources|priority|message|notebook|wildcard_constraints|benchmark)\s*:/;

function stripComments(line: string): string {
  // Naive: strip everything after a `#` not inside a string. The Snakefile DSL
  // we ship uses double-quoted templates only, so this is enough.
  let inString: string | null = null;
  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (inString) {
      if (ch === inString && line[i - 1] !== "\\") inString = null;
      continue;
    }
    if (ch === '"' || ch === "'") {
      inString = ch;
      continue;
    }
    if (ch === "#") return line.slice(0, i);
  }
  return line;
}

function extractTemplates(block: string): string[] {
  const out: string[] = [];
  // Capture quoted file path templates like `"results/qc/{sample}.html"`.
  const quoted = block.matchAll(/(["'])((?:\\.|[^\\])*?)\1/g);
  for (const m of quoted) {
    if (m[2]) out.push(m[2]);
  }
  // Capture path-style identifiers built with the pathlib `RESULTS / "..."`
  // pattern. Best-effort: any token containing `/` and a `{wildcard}` is a
  // template even if it spans operators.
  const composite = block.matchAll(/RESULTS\s*\/\s*["']([^"']+)["']\s*(\/\s*["']([^"']+)["'])*/g);
  for (const m of composite) {
    if (m.index == null) continue;
    const segment = block.slice(m.index).split(/[\n,]/)[0];
    if (!segment) continue;
    const parts = segment.match(/["']([^"']+)["']/g);
    if (parts && parts.length > 0) {
      out.push(parts.map((p) => p.replace(/["']/g, "")).join("/"));
    }
  }
  return out;
}

function readSection(lines: string[], start: number): { content: string; next: number } {
  // Section value is everything indented under `<section>:` until the next
  // section heading or the next `rule <name>:` or EOF.
  const startLine = lines[start] ?? "";
  const baseIndent = (startLine.match(/^(\s+)/)?.[1]?.length ?? 0) + 4;
  const out: string[] = [];
  let i = start + 1;
  for (; i < lines.length; i += 1) {
    const raw = lines[i] ?? "";
    const stripped = stripComments(raw);
    if (stripped.trim().length === 0) {
      out.push("");
      continue;
    }
    const indent = raw.match(/^(\s+)/)?.[1]?.length ?? 0;
    if (indent < baseIndent) break;
    if (RULE_HEADING.test(stripped)) break;
    if (SECTION_HEADING.test(stripped) && indent === baseIndent - 4) break;
    out.push(stripped);
  }
  return { content: out.join("\n"), next: i };
}

export function parseSnakefile(source: string): SnakemakeRule[] {
  const lines = source.split(/\r?\n/);
  const rules: SnakemakeRule[] = [];

  let i = 0;
  while (i < lines.length) {
    const lineRaw = lines[i] ?? "";
    const stripped = stripComments(lineRaw);
    const ruleMatch = stripped.match(RULE_HEADING);
    if (!ruleMatch || !ruleMatch[1]) {
      i += 1;
      continue;
    }
    const name: string = ruleMatch[1];
    const ruleStartLine = i + 1;
    let cursor = i + 1;
    const rule: SnakemakeRule = {
      name,
      inputs: [],
      outputs: [],
      conda: null,
      threads: null,
      shell: null,
      line: ruleStartLine,
    };

    while (cursor < lines.length) {
      const raw = lines[cursor] ?? "";
      const stripped2 = stripComments(raw);
      if (stripped2.trim().length === 0) {
        cursor += 1;
        continue;
      }
      const headingMatch = stripped2.match(SECTION_HEADING);
      if (!headingMatch) {
        // Either we hit a new top-level rule or random Python; bail.
        if (RULE_HEADING.test(stripped2)) break;
        cursor += 1;
        continue;
      }
      const section = headingMatch[1];
      // Inline form: `<section>: value` — capture the tail then advance one line.
      const inlineSplit = stripped2.indexOf(":");
      const inlineTail = inlineSplit >= 0 ? stripped2.slice(inlineSplit + 1).trim() : "";
      let content: string;
      let next: number;
      if (inlineTail.length > 0) {
        content = inlineTail;
        next = cursor + 1;
      } else {
        ({ content, next } = readSection(lines, cursor));
      }
      cursor = next;
      if (section === "input") {
        rule.inputs.push(...extractTemplates(content));
      } else if (section === "output") {
        rule.outputs.push(...extractTemplates(content));
      } else if (section === "conda") {
        const m = content.match(/["']([^"']+)["']/);
        rule.conda = m?.[1] ?? null;
      } else if (section === "threads") {
        const m = content.match(/(\d+)/);
        rule.threads = m && m[1] ? Number.parseInt(m[1], 10) : null;
      } else if (section === "shell" || section === "run" || section === "script") {
        rule.shell = content.trim();
      }
    }

    rules.push(rule);
    i = cursor;
  }

  return rules;
}

export function buildGraph(rules: SnakemakeRule[]): SnakemakeGraph {
  const nodes: SnakemakeNode[] = rules.map((r) => ({
    id: r.name,
    label: r.name,
    rule: r,
  }));

  // Build an index of which rule produces which output template.
  const producerByOutput = new Map<string, string>();
  for (const r of rules) {
    for (const o of r.outputs) {
      producerByOutput.set(o, r.name);
    }
  }

  const edges: SnakemakeEdge[] = [];
  const seen = new Set<string>();
  for (const r of rules) {
    for (const inp of r.inputs) {
      const producer = producerByOutput.get(inp);
      if (producer && producer !== r.name) {
        const key = `${producer}->${r.name}::${inp}`;
        if (seen.has(key)) continue;
        seen.add(key);
        edges.push({ id: key, source: producer, target: r.name, via: inp });
      }
    }
  }

  return { nodes, edges };
}

/**
 * Apply a deterministic top-down layout. React Flow expects {x, y} positions;
 * we lay rules out by Kahn-style topological levels with a fixed column width.
 */
export function layoutGraph(
  graph: SnakemakeGraph,
  options: { columnWidth?: number; rowHeight?: number } = {},
): { id: string; x: number; y: number }[] {
  const colW = options.columnWidth ?? 220;
  const rowH = options.rowHeight ?? 120;
  const incoming = new Map<string, Set<string>>();
  for (const n of graph.nodes) incoming.set(n.id, new Set());
  for (const e of graph.edges) incoming.get(e.target)?.add(e.source);

  const levels = new Map<string, number>();
  const queue: string[] = [];
  for (const n of graph.nodes) {
    if ((incoming.get(n.id)?.size ?? 0) === 0) {
      levels.set(n.id, 0);
      queue.push(n.id);
    }
  }
  while (queue.length > 0) {
    const cur = queue.shift()!;
    const curLevel = levels.get(cur) ?? 0;
    for (const e of graph.edges.filter((x) => x.source === cur)) {
      const next = e.target;
      const nextLevel = Math.max(levels.get(next) ?? 0, curLevel + 1);
      if ((levels.get(next) ?? -1) !== nextLevel) {
        levels.set(next, nextLevel);
        queue.push(next);
      }
    }
  }

  const byLevel = new Map<number, string[]>();
  for (const n of graph.nodes) {
    const l = levels.get(n.id) ?? 0;
    if (!byLevel.has(l)) byLevel.set(l, []);
    byLevel.get(l)!.push(n.id);
  }

  const positions: { id: string; x: number; y: number }[] = [];
  for (const [lvl, ids] of byLevel.entries()) {
    ids.forEach((id, idx) => {
      positions.push({ id, x: lvl * colW, y: idx * rowH });
    });
  }
  return positions;
}
