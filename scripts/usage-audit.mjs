#!/usr/bin/env node
/**
 * Token usage of Claude Code runs in this folder, from the session logs (main conversation and every helper), split
 * into time windows so two runs can be compared.
 *
 *   node scripts/usage-audit.mjs --window "before=,2026-12-14T18:42:09Z" --window "now=2026-12-14T18:42:09Z," [--leads before=10,now=1]
 *
 * A window is name=from,to (ISO times, either side may be empty). Each model turn counts once, in the window of its
 * timestamp. "Read" is the conversation a turn re-reads (cache read + cache write + fresh input); it drives most of
 * the cost and the usage limit. Logs: ~/.claude/projects/<this folder's key>/.
 */
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { homedir } from "node:os";
import { parseArgs } from "node:util";

const { values } = parseArgs({ options: { window: { type: "string", multiple: true }, leads: { type: "string" }, dir: { type: "string" } } });
const key = process.cwd().replace(/[:\\/]/g, "-").replace(/^(.)/, (c) => c.toLowerCase());
const dir = values.dir ?? join(homedir(), ".claude", "projects", key);
const windows = (values.window ?? ["all=,"]).map((w) => {
  const [name, range] = w.split("=");
  const [from, to] = range.split(",");
  return { name, from: from ? Date.parse(from) : -Infinity, to: to ? Date.parse(to) : Infinity };
});
const leads = Object.fromEntries((values.leads ?? "").split(",").filter(Boolean).map((s) => s.split("=")).map(([k, v]) => [k, Number(v)]));
const stats = {};
const seen = new Set();
function scan(file, isHelper) {
  for (const line of readFileSync(file, "utf8").split("\n")) {
    if (!line.includes('"usage"')) continue;
    let j;
    try { j = JSON.parse(line); } catch { continue; }
    const u = j.message?.usage;
    if (j.type !== "assistant" || !u || !j.message.id || seen.has(j.message.id)) continue;
    seen.add(j.message.id);
    const t = Date.parse(j.timestamp);
    const w = windows.find((w) => t >= w.from && t < w.to);
    if (!w) continue;
    const model = (j.message.model ?? "?").replace(/^claude-/, "").replace(/-\d{8}$/, "");
    const who = isHelper ? "helpers" : "main";
    const s = (stats[w.name] ??= {});
    const r = (s[`${who} · ${model}`] ??= { turns: 0, read: 0, out: 0 });
    r.turns++;
    r.read += (u.input_tokens ?? 0) + (u.cache_creation_input_tokens ?? 0) + (u.cache_read_input_tokens ?? 0);
    r.out += u.output_tokens ?? 0;
  }
}
function walk(d, depth) {
  for (const e of readdirSync(d, { withFileTypes: true })) {
    const p = join(d, e.name);
    if (e.isDirectory()) walk(p, depth + 1);
    else if (p.endsWith(".jsonl")) scan(p, depth > 0);
  }
}
walk(dir, 0);
const M = (n) => `${(n / 1e6).toFixed(2)}M`;
for (const w of windows) {
  const s = stats[w.name] ?? {};
  const tot = { turns: 0, read: 0, out: 0 };
  console.log(`\n${w.name}${leads[w.name] ? ` (${leads[w.name]} leads)` : ""}`);
  console.log("who · model | turns | read | output");
  for (const [k, r] of Object.entries(s).sort((a, b) => b[1].read - a[1].read)) {
    console.log(`${k} | ${r.turns} | ${M(r.read)} | ${M(r.out)}`);
    tot.turns += r.turns; tot.read += r.read; tot.out += r.out;
  }
  console.log(`TOTAL | ${tot.turns} | ${M(tot.read)} | ${M(tot.out)}`);
  if (leads[w.name]) console.log(`per lead | ${Math.round(tot.turns / leads[w.name])} | ${M(tot.read / leads[w.name])} | ${M(tot.out / leads[w.name])}`);
}
