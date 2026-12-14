#!/usr/bin/env node
/**
 * Puts a proposal together from a run folder, without an AI: the memo-writer's plan (plan.json) and the seat-writers'
 * files (seats-*.json), seats in the plan's order, without `hook`; every `checks` merged; `dropped` and `fit` kept
 * out of the memo (reported instead). Writes draft.json (the memo fields) and prints one line.
 *
 *   node scripts/proposal-assemble.mjs <run lead folder>
 *
 * Then: node scripts/proposal-assemble.mjs <dir> --save <verdicts.json> writes save-memo.json for Telltale save_memo
 * (lead_id from unwritten.json, gift_ideas [], checker_report with the verdicts).
 */
import { readFileSync, writeFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { parseArgs } from "node:util";

const { values, positionals } = parseArgs({ allowPositionals: true, options: { save: { type: "string" } } });
const dir = positionals[0];
const read = (f) => JSON.parse(readFileSync(join(dir, f), "utf8"));
const plan = read("plan.json");
const written = readdirSync(dir).filter((f) => /^seats-.*\.json$/.test(f)).map(read);
const byTarget = new Map(written.flatMap((w) => w.seats ?? []).map((s) => [s.target_id, s]));
const dropped = [...(plan.dropped ?? []), ...written.flatMap((w) => w.dropped ?? [])];
const missing = [];
const seats = (plan.sends.seats ?? []).flatMap((p) => {
  const s = byTarget.get(p.target_id);
  if (!s) {
    missing.push(p.target_id);
    return [];
  }
  const { hook, ...rest } = s;
  return [rest];
});
const { dropped: _d, fit, ...memo } = plan;
memo.sends = { ...plan.sends, seats, checks: [...(plan.sends.checks ?? []), ...written.flatMap((w) => w.checks ?? [])] };
writeFileSync(join(dir, "draft.json"), JSON.stringify(memo, null, 1));
console.log(`draft: ${seats.length} seats${missing.length ? `, ${missing.length} plan seats not written (${missing.join(", ")})` : ""}, dropped ${dropped.length}, fit: ${fit ?? "-"} → ${join(dir, "draft.json")}`);

if (values.save) {
  const verdicts = JSON.parse(readFileSync(values.save, "utf8"));
  const lead = read("unwritten.json");
  const { sends, ...rest } = memo;
  const { dropped: _x, fit: _f, ...cleanSends } = sends;
  const payload = { lead_id: lead.lead_id, ...rest, gift_ideas: [], sends: cleanSends, checker_report: { verdicts } };
  writeFileSync(join(dir, "save-memo.json"), JSON.stringify(payload));
  console.log(`save-memo.json: ${verdicts.length} verdicts`);
}
