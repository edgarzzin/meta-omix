import { describe, expect, it } from "vitest";

import { buildGraph, layoutGraph, parseSnakefile } from "@/lib/snakefile-parser";

const SIMPLE = `
rule all:
    input:
        "results/x.tsv"

rule fastqc:
    input:
        "raw/{sample}.fq.gz"
    output:
        "results/qc/{sample}.html"
    conda:
        "envs/qc.yaml"
    threads: 2
    shell:
        "fastqc {input}"

rule deseq2:
    input:
        "results/qc/{sample}.html"
    output:
        "results/x.tsv"
    threads: 4
    shell:
        "Rscript run.R"
`;

describe("snakefile-parser", () => {
  it("extracts rule names", () => {
    const rules = parseSnakefile(SIMPLE);
    expect(rules.map((r) => r.name)).toEqual(["all", "fastqc", "deseq2"]);
  });

  it("extracts inputs/outputs templates", () => {
    const rules = parseSnakefile(SIMPLE);
    const fastqc = rules.find((r) => r.name === "fastqc");
    expect(fastqc).toBeTruthy();
    expect(fastqc?.inputs).toContain("raw/{sample}.fq.gz");
    expect(fastqc?.outputs).toContain("results/qc/{sample}.html");
  });

  it("extracts conda + threads + shell", () => {
    const rules = parseSnakefile(SIMPLE);
    const fastqc = rules.find((r) => r.name === "fastqc");
    expect(fastqc?.conda).toBe("envs/qc.yaml");
    expect(fastqc?.threads).toBe(2);
    expect(fastqc?.shell).toContain("fastqc {input}");
  });

  it("infers edges from output→input matches", () => {
    const rules = parseSnakefile(SIMPLE);
    const graph = buildGraph(rules);
    const fromFastqc = graph.edges.find(
      (e) => e.source === "fastqc" && e.target === "deseq2",
    );
    expect(fromFastqc).toBeTruthy();
    const fromDeseq = graph.edges.find(
      (e) => e.source === "deseq2" && e.target === "all",
    );
    expect(fromDeseq).toBeTruthy();
  });

  it("layouts nodes by topological level", () => {
    const rules = parseSnakefile(SIMPLE);
    const graph = buildGraph(rules);
    const positions = layoutGraph(graph, { columnWidth: 200, rowHeight: 100 });
    const fastqc = positions.find((p) => p.id === "fastqc");
    const deseq2 = positions.find((p) => p.id === "deseq2");
    const all = positions.find((p) => p.id === "all");
    expect(fastqc?.x ?? 0).toBeLessThan(deseq2?.x ?? 0);
    expect(deseq2?.x ?? 0).toBeLessThan(all?.x ?? 0);
  });

  it("ignores empty source", () => {
    expect(parseSnakefile("")).toEqual([]);
    expect(buildGraph([])).toEqual({ nodes: [], edges: [] });
  });
});
