#!/usr/bin/env node
/* FE-GAP-010 — pre-commit / CI guard.
 * Re-runs codegen into a temp file and fails if the committed
 * lib/api-types.generated.ts diverges. Stays offline-tolerant via the
 * snapshot fallback handled by codegen-api.mjs.
 */
import { execFileSync } from "node:child_process";
import { readFileSync, copyFileSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

const WEB_ROOT = resolve(import.meta.dirname, "..");
const COMMITTED = join(WEB_ROOT, "lib", "api-types.generated.ts");

const tmp = mkdtempSync(join(tmpdir(), "metaomix-codegen-check-"));
const backup = join(tmp, "committed.ts");
copyFileSync(COMMITTED, backup);

try {
  execFileSync(process.execPath, [join(WEB_ROOT, "scripts", "codegen-api.mjs")], {
    stdio: "inherit",
    env: process.env,
  });
  const fresh = readFileSync(COMMITTED, "utf8");
  const old = readFileSync(backup, "utf8");
  if (fresh !== old) {
    process.stderr.write(
      `\n[codegen:check] FAIL — lib/api-types.generated.ts diverges from current OpenAPI schema.\n` +
        `Run \`pnpm --filter @metaomix/web codegen:api\` and commit the diff.\n`,
    );
    process.exit(1);
  }
  process.stderr.write(`[codegen:check] OK — generated types match committed snapshot.\n`);
} finally {
  rmSync(tmp, { recursive: true, force: true });
}
