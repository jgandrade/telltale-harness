#!/usr/bin/env node
/**
 * Saves the JSON a helper agent returned, read from its transcript file, to a run-folder file, so the orchestrator
 * never retypes it. Takes the last JSON object or array in the helper's final message (a ```json block or bare).
 *
 *   node scripts/agent-result.mjs <agent id | transcript.jsonl> --out <file.json>
 *
 * Prints one line: the top-level keys and array sizes.
 */
import { readFileSync, writeFileSync, mkdirSync, existsSync, statSync, readdirSync } from "node:fs";
import { dirname, basename, join } from "node:path";
import { homedir } from "node:os";
import { parseArgs } from "node:util";

const { values, positionals } = parseArgs({ allowPositionals: true, options: { out: { type: "string" } } });
if (!positionals[0] || !values.out) {
  console.error("Usage: node scripts/agent-result.mjs <transcript> --out <file.json>");
  process.exit(1);
}
// Accept a transcript path or a bare agent id (found under ~/.claude/projects/<this folder>/*/subagents/).
let file = positionals[0];
if (!existsSync(file) || statSync(file).size === 0) {
  const id = basename(file).replace(/\.(output|jsonl)$/, "").replace(/^agent-/, "");
  const root = join(homedir(), ".claude", "projects", process.cwd().replace(/[:\\/]/g, "-").replace(/^(.)/, (c) => c.toLowerCase()));
  for (const s of readdirSync(root)) {
    const p = join(root, s, "subagents", `agent-${id}.jsonl`);
    if (existsSync(p)) file = p;
  }
}
let last = "";
for (const line of readFileSync(file, "utf8").split("\n")) {
  if (!line.includes('"assistant"')) continue;
  try {
    const j = JSON.parse(line);
    if (j.type !== "assistant") continue;
    for (const c of j.message?.content ?? []) {
      if (c.type === "text" && c.text.trim()) last = c.text;
      // A helper may hand its report back through a tool call instead of a final text message.
      if (c.type === "tool_use" && /handback/i.test(c.name)) {
        const v = Object.values(c.input ?? {}).find((x) => typeof x === "string" && /[[{]/.test(x));
        if (v) last = v;
      }
    }
  } catch {}
}
const fenced = [...last.matchAll(/```(?:json)?\s*([\s\S]*?)```/g)].map((m) => m[1]);
const candidates = fenced.length ? fenced.reverse() : [last];
let data;
for (const c of candidates) {
  const s = c.trim();
  const start = s.search(/[[{]/);
  if (start < 0) continue;
  for (let end = s.length; end > start; end--) {
    if (!"}]".includes(s[end - 1])) continue;
    try {
      data = JSON.parse(s.slice(start, end));
      break;
    } catch {}
  }
  if (data !== undefined) break;
}
if (data === undefined) {
  console.error(`No JSON found in the final message: ${last.slice(0, 200)}`);
  process.exit(1);
}
mkdirSync(dirname(values.out), { recursive: true });
writeFileSync(values.out, JSON.stringify(data, null, 2));
const shape = Array.isArray(data)
  ? `${data.length} items`
  : Object.entries(data).map(([k, v]) => (Array.isArray(v) ? `${k}[${v.length}]` : k)).join(", ");
console.log(`saved ${shape} → ${values.out}`);
