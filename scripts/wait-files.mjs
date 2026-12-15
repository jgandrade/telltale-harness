#!/usr/bin/env node
/**
 * Waits until every given output file is written, so an orchestrator that started a batch of helpers wakes once for
 * the whole batch, not once per helper. Helpers run in the background, and each one that finishes wakes the
 * orchestrator, which re-reads its whole conversation only to note "still waiting" (2026-12-15: 50 of 173 turns, 11M
 * tokens, in one 3-lead wave). While this command runs, those notices queue up and arrive together with its result.
 *
 *   node scripts/wait-files.mjs <file> [<file> ...] [--timeout 540]
 *
 * Run it with the Bash tool's timeout at 600000 (10 minutes); the default 2 minutes cuts it off. A file is ready when
 * it is not empty and, for .json, parses. Prints one line; exits 0 when all are ready, 2 on timeout (run it again
 * with the files still missing, or go on without them).
 */
import { readFileSync, statSync } from "node:fs";
import { basename } from "node:path";
import { parseArgs } from "node:util";

const { values, positionals } = parseArgs({ allowPositionals: true, options: { timeout: { type: "string", default: "540" } } });
if (positionals.length === 0) {
  console.error("Usage: node scripts/wait-files.mjs <file> [<file> ...] [--timeout 540]");
  process.exit(1);
}
const ready = (f) => {
  try {
    if (statSync(f).size === 0) return false;
    if (f.endsWith(".json")) JSON.parse(readFileSync(f, "utf8"));
    return true;
  } catch {
    return false;
  }
};
const start = Date.now();
const limit = Number(values.timeout) * 1000;
for (;;) {
  const missing = positionals.filter((f) => !ready(f));
  const secs = Math.round((Date.now() - start) / 1000);
  if (missing.length === 0) {
    console.log(`all ${positionals.length} ready after ${secs}s`);
    process.exit(0);
  }
  if (Date.now() - start >= limit) {
    console.log(`timeout after ${secs}s: ${positionals.length - missing.length} of ${positionals.length} ready; missing ${missing.map((f) => basename(f)).join(", ")}`);
    process.exit(2);
  }
  await new Promise((r) => setTimeout(r, 5000));
}
