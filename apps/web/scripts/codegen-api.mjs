#!/usr/bin/env node
/* FE-GAP-010 — openapi-typescript codegen.
 *
 * Tries to fetch the live OpenAPI schema from $API_URL/openapi.json. Falls back
 * to the committed snapshot at apps/web/openapi/snapshot.json when the server
 * is unreachable (offline dev, CI without backend service). The output
 * lib/api-types.generated.ts must be committed; the corresponding CI job
 * (codegen-check) regenerates and fails on diff.
 */
import { execFileSync } from "node:child_process";
import { existsSync, mkdtempSync, writeFileSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

const WEB_ROOT = resolve(import.meta.dirname, "..");
const SNAPSHOT_PATH = join(WEB_ROOT, "openapi", "snapshot.json");
const OUTPUT_PATH = join(WEB_ROOT, "lib", "api-types.generated.ts");
const API_URL = process.env.API_URL ?? "http://localhost:8000";
const REMOTE_OPENAPI = `${API_URL}/openapi.json`;

async function fetchRemote() {
  try {
    const res = await fetch(REMOTE_OPENAPI, { signal: AbortSignal.timeout(3000) });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const json = await res.json();
    process.stderr.write(`[codegen] using live API at ${REMOTE_OPENAPI}\n`);
    return json;
  } catch (err) {
    process.stderr.write(
      `[codegen] live API unavailable (${(err && err.message) || err}); using snapshot\n`,
    );
    return null;
  }
}

const remote = await fetchRemote();
let schemaPath;
let cleanupTmp = null;
if (remote) {
  const dir = mkdtempSync(join(tmpdir(), "metaomix-codegen-"));
  schemaPath = join(dir, "openapi.json");
  writeFileSync(schemaPath, JSON.stringify(remote));
  cleanupTmp = () => rmSync(dir, { recursive: true, force: true });
} else if (existsSync(SNAPSHOT_PATH)) {
  schemaPath = SNAPSHOT_PATH;
} else {
  process.stderr.write(
    `[codegen] FATAL: no live API and snapshot missing at ${SNAPSHOT_PATH}\n`,
  );
  process.exit(2);
}

const bin = join(WEB_ROOT, "node_modules", ".bin", "openapi-typescript");
try {
  execFileSync(bin, [schemaPath, "-o", OUTPUT_PATH], { stdio: "inherit" });
} finally {
  cleanupTmp?.();
}

const generated = readFileSync(OUTPUT_PATH, "utf8");
const lines = generated.split("\n").length;
process.stderr.write(`[codegen] wrote ${OUTPUT_PATH} (${lines} lines)\n`);
