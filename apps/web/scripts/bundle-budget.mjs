#!/usr/bin/env node
/**
 * FE-GAP-080 — bundle budget enforcement.
 *
 * Walks `.next/static/chunks/` after `pnpm build` and asserts that the
 * critical entry chunks (`main-*`, `framework-*`, `pages/_app-*`) sum to
 * under 130 KB gzipped. Fails CI when over budget.
 */
import { readdir, readFile, stat } from "node:fs/promises";
import { gzipSync } from "node:zlib";
import { join, resolve } from "node:path";

const ROOT = resolve(import.meta.dirname, "..");
const CHUNK_DIR = join(ROOT, ".next", "static", "chunks");
const BUDGET_KB = Number.parseInt(process.env.BUNDLE_BUDGET_KB ?? "130", 10);

async function listChunks(dir) {
  const entries = await readdir(dir, { withFileTypes: true });
  const out = [];
  for (const e of entries) {
    const p = join(dir, e.name);
    if (e.isDirectory()) out.push(...(await listChunks(p)));
    else if (e.name.endsWith(".js")) out.push(p);
  }
  return out;
}

const isEntryChunk = (name) =>
  /^main(-app)?-[a-f0-9]+\.js$/.test(name) ||
  /^framework-[a-f0-9]+\.js$/.test(name) ||
  /^webpack-[a-f0-9]+\.js$/.test(name) ||
  name === "main.js" ||
  name === "main-app.js";

const stat_ = await stat(CHUNK_DIR).catch(() => null);
if (!stat_ || !stat_.isDirectory()) {
  process.stderr.write(`[bundle-budget] FATAL: ${CHUNK_DIR} missing — run pnpm build first.\n`);
  process.exit(2);
}

const all = await listChunks(CHUNK_DIR);
const entries = all.filter((p) => isEntryChunk(p.split("/").pop() ?? ""));

let totalGz = 0;
const detail = [];
for (const p of entries) {
  const buf = await readFile(p);
  const gz = gzipSync(buf).length;
  totalGz += gz;
  detail.push({ name: p.replace(`${ROOT}/`, ""), raw: buf.length, gz });
}

detail.sort((a, b) => b.gz - a.gz);
process.stderr.write(`Entry chunks (gzipped):\n`);
for (const d of detail) {
  process.stderr.write(
    `  ${d.name}\t${(d.gz / 1024).toFixed(1)} KB gz\t(${(d.raw / 1024).toFixed(1)} KB raw)\n`,
  );
}
process.stderr.write(`Total entry: ${(totalGz / 1024).toFixed(1)} KB gz / ${BUDGET_KB} KB budget\n`);

// Hint: confirm Plotly, React-Flow, React-PDF, Monaco are NOT in the entry.
const HEAVY = ["plotly", "reactflow", "@react-pdf", "monaco-editor"];
for (const heavy of HEAVY) {
  const leaked = entries.find((p) => p.toLowerCase().includes(heavy));
  if (leaked) {
    process.stderr.write(`[bundle-budget] FAIL — ${heavy} leaked into entry: ${leaked}\n`);
    process.exit(1);
  }
}

if (totalGz / 1024 > BUDGET_KB) {
  process.stderr.write(
    `[bundle-budget] FAIL — entry chunks ${(totalGz / 1024).toFixed(1)} KB gz > ${BUDGET_KB} KB.\n`,
  );
  process.exit(1);
}
process.stderr.write(`[bundle-budget] OK — ${(totalGz / 1024).toFixed(1)} KB gz under ${BUDGET_KB} KB.\n`);
