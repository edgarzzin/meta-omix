import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { NextResponse } from "next/server";

/**
 * Server route — returns the raw `Snakefile` content for a known pipeline
 * `kind`. Used by `/pipelines/[kind]` to drive the React Flow DAG viewer
 * (`FE-GAP-040`). Whitelisted to the three pipelines under
 * `pipelines/snakemake/` to avoid path traversal.
 */
const ALLOWED = new Set(["rnaseq", "scrna", "microbiome"]);

export const dynamic = "force-dynamic";

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ kind: string }> },
): Promise<NextResponse> {
  const { kind } = await params;
  if (!ALLOWED.has(kind)) {
    return NextResponse.json({ error: "unknown pipeline kind" }, { status: 404 });
  }
  const path = join(process.cwd(), "..", "..", "pipelines", "snakemake", kind, "Snakefile");
  try {
    const content = await readFile(path, "utf-8");
    return new NextResponse(content, {
      headers: { "content-type": "text/plain; charset=utf-8" },
    });
  } catch (err) {
    return NextResponse.json(
      { error: "failed to read Snakefile", detail: String(err) },
      { status: 500 },
    );
  }
}
