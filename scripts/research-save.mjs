#!/usr/bin/env node
/**
 * Builds a proposal lead's save_research payload from its run folder, without an AI, so the orchestrator never
 * assembles or reads the research by hand (/research step e). Files in the lead folder:
 *   researcher.json   the lead's own researcher result ({ lead_id, facts })
 *   targets.json      the account-picker result ({ targets: [{ position, name, ... facts }], getleads, shortfall })
 *   target-<n>.json   the researcher result for the picker's target at position n ({ facts })
 * A target's facts are the picker's first fact plus its researcher's, deduplicated by quote. A target is dropped when
 * it has no fact or its only facts are its title (kind "role"); an account-news fact (kind "company") keeps it.
 * Writes save-research.json and prints one line (kept, dropped and why, GetLeads records, the picker's shortfall).
 *
 *   node scripts/research-save.mjs <lead folder> [--lead <lead id>] [--send]
 *
 * --send also calls Telltale save_research (scripts/telltale.mjs; needs TELLTALE_MCP_TOKEN) and writes
 * save-research-out.json. Exit 2 when nothing can be saved (no lead fact or no target left): mark_no_detail instead.
 */
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";
import { parseArgs } from "node:util";

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: { lead: { type: "string" }, send: { type: "boolean" } },
});
const dir = positionals[0];
if (!dir) {
  console.error("Usage: node scripts/research-save.mjs <lead folder> [--lead <lead id>] [--send]");
  process.exit(1);
}
const read = (f) => (existsSync(join(dir, f)) ? JSON.parse(readFileSync(join(dir, f), "utf8")) : null);
const kinds = new Set(["role", "company", "achievement", "content", "other"]);
const clean = (facts) => {
  const seen = new Set();
  return (facts ?? [])
    .filter((x) => x && x.quote && /^https?:\/\//.test(x.source_url ?? "") && !seen.has(x.quote) && seen.add(x.quote))
    .map((x) => ({ claim: x.claim, source_url: x.source_url, quote: x.quote, kind: kinds.has(x.kind) ? x.kind : "other" }));
};

const lead = read("researcher.json") ?? {};
const picker = read("targets.json") ?? read("picker.json");
const leadId = values.lead ?? lead.lead_id;
if (!leadId || !picker) {
  console.error(`missing ${!leadId ? "the lead id (researcher.json or --lead)" : "targets.json (the account-picker result)"}`);
  process.exit(1);
}
// GetLeads is how the picker finds the people at each account; without it a proposal comes out with a handful of
// seats (2026-12-15: 10 and 8). Hold the lead instead of saving thin research.
const glNote = `${picker.getleads?.note ?? ""} ${picker.shortfall ?? ""}`;
if (!picker.getleads?.records_bought && /getleads[^.]*(fail|unavailable|down|not found|could not|couldn't|error|404|timed? ?out)/i.test(glNote)) {
  console.log(`HOLD: GetLeads did not answer for the account-picker (${(picker.getleads?.note ?? "").slice(0, 120)}). Nothing saved; research this lead again when GetLeads works.`);
  process.exit(3);
}
const leadFacts = clean(lead.facts);
const kept = [];
const dropped = [];
for (const t of picker.targets ?? []) {
  const own = read(`target-${t.position}.json`) ?? read(`t${String(t.position).padStart(2, "0")}.json`);
  const facts = clean([...(t.facts ?? []), ...(own?.facts ?? [])]);
  if (facts.length === 0) {
    dropped.push(`${t.name} (no fact)`);
    continue;
  }
  if (facts.every((f) => f.kind === "role")) {
    dropped.push(`${t.name} (title only)`);
    continue;
  }
  kept.push({
    position: 0, name: t.name, title: t.title, company: t.company, company_domain: t.company_domain ?? null,
    linkedin_url: t.linkedin_url ?? null, why: t.why, source_url: t.source_url, facts,
  });
}
kept.forEach((t, i) => (t.position = i + 1));
writeFileSync(join(dir, "save-research.json"), JSON.stringify({ lead_id: leadId, targets: kept, facts: leadFacts }, null, 1));

const gl = picker.getleads ?? {};
const parts = [
  `${kept.length} targets kept`,
  dropped.length ? `dropped ${dropped.join(", ")}` : null,
  `${leadFacts.length} lead facts`,
  `GetLeads ${gl.records_bought ?? "?"} records${gl.note ? ` (${gl.note})` : ""}`,
  picker.shortfall ? `shortfall: ${picker.shortfall}` : null,
].filter(Boolean);
console.log(parts.join("; "));
if (leadFacts.length === 0 || kept.length === 0) {
  console.log(`nothing to save: ${leadFacts.length === 0 ? "the lead has no fact" : "no target has a true detail"} (mark_no_detail)`);
  process.exit(2);
}

if (values.send) {
  const r = spawnSync(process.execPath, [join(dirname(fileURLToPath(import.meta.url)), "telltale.mjs"), "save_research",
    "--args", join(dir, "save-research.json"), "--out", join(dir, "save-research-out.json")], { encoding: "utf8" });
  process.stdout.write(r.stdout || r.stderr);
  process.exit(r.status ?? 1);
}
