#!/usr/bin/env node
/**
 * Puts a proposal together from a run folder, without an AI: the memo-writer's plan (plan.json) and the seat-writers'
 * files (seats-*.json), seats in the plan's order, without `hook`; every `checks` merged; `dropped` kept out of the
 * memo (reported instead). Writes draft.json (the memo fields) and prints one line per step.
 *
 *   node scripts/proposal-assemble.mjs <lead folder> [--fix [--checks <file,file>]] [--save [--verdicts <file>]] [--send]
 *
 * --fix   applies the fact-checkers' replacement wording: each `unsupported` item of check-*.json with `text` and `fix`
 *         is replaced in its seat (by target_id) or, without one, in the frame (a `fix` of "" removes the line), and
 *         each `fields` item with a `fix` replaces that written value. Lists any fix it could not apply and writes
 *         them to fix-left.json ([{ file, target_id, where, text, problem }]): only those go back to a writer.
 *         --checks limits it to the named check files (a second pass after a redo).
 * --save  merges the verdicts of every check-*.json (a later file wins for the same fact) or reads --verdicts, and
 *         writes save-memo.json for Telltale save_memo (lead_id from unwritten.json, gift_ideas []). Exit 2, with no
 *         file written, when a verdict failed (names the seats to redo) or a cited fact has no verdict.
 * --send  also calls save_memo (scripts/telltale.mjs; needs TELLTALE_MCP_TOKEN) → save-out.json, and prints its line.
 * With --fix, --save or --send the draft is rebuilt from plan and seats only when draft.json does not exist yet.
 */
import { readFileSync, writeFileSync, readdirSync, existsSync, statSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";
import { parseArgs } from "node:util";

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: { fix: { type: "boolean" }, checks: { type: "string" }, save: { type: "boolean" }, verdicts: { type: "string" }, send: { type: "boolean" } },
});
const dir = positionals[0];
if (!dir) {
  console.error("Usage: node scripts/proposal-assemble.mjs <lead folder> [--fix] [--save [--verdicts file]] [--send]");
  process.exit(1);
}
const read = (f) => JSON.parse(readFileSync(join(dir, f), "utf8"));
const checkFiles = () =>
  readdirSync(dir)
    .filter((f) => /^check-.*\.json$/.test(f) && !f.startsWith("check-in-"))
    .sort((a, b) => statSync(join(dir, a)).mtimeMs - statSync(join(dir, b)).mtimeMs);
const later = values.fix || values.save || values.send;

let memo;
if (later && existsSync(join(dir, "draft.json"))) {
  memo = read("draft.json");
} else {
  const plan = read("plan.json");
  // Oldest first, so a redone seat (seats-<n>-<n>.json, written later) replaces its first version.
  const written = readdirSync(dir)
    .filter((f) => /^seats-\d+-\d+\.json$/.test(f))
    .sort((a, b) => statSync(join(dir, a)).mtimeMs - statSync(join(dir, b)).mtimeMs)
    .map(read);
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
  const { dropped: _d, fit: _f, ...rest } = plan; // `fit` is no longer written; an old plan's is left out
  memo = rest;
  memo.sends = { ...plan.sends, seats, checks: [...(plan.sends.checks ?? []), ...written.flatMap((w) => w.checks ?? [])] };
  writeFileSync(join(dir, "draft.json"), JSON.stringify(memo, null, 1));
  console.log(`draft: ${seats.length} seats${missing.length ? `, ${missing.length} plan seats not written (${missing.join(", ")})` : ""}, dropped ${dropped.length}`);
}

if (values.fix) {
  const replaceIn = (v, from, to, hit) => {
    if (typeof v === "string") return v.includes(from) ? (hit.n++, v.split(from).join(to).replace(/ {2,}/g, " ").trim()) : v;
    // A line a fix emptied is removed from its list (a `why` line, a `first_bet` line).
    if (Array.isArray(v)) return v.map((x) => replaceIn(x, from, to, hit)).filter((x, i) => !(x === "" && v[i] !== ""));
    if (v && typeof v === "object") return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, replaceIn(x, from, to, hit)]));
    return v;
  };
  let applied = 0;
  const left = [];
  const leftItems = [];
  const only = values.checks ? new Set(values.checks.split(",").map((x) => x.trim())) : null;
  const seatTarget = (u) => {
    // An older check lists a plain sentence starting "seat N:": find that seat's target.
    const n = typeof u === "string" ? u.match(/^seat (\d+)/i)?.[1] : null;
    return n ? memo.sends.seats[Number(n) - 1]?.target_id ?? null : null;
  };
  for (const f of checkFiles().filter((x) => !only || only.has(x))) {
    const check = read(f);
    for (const fld of check.fields ?? []) {
      if (typeof fld.fix === "string" && fld.fix && memo.variables && fld.key in memo.variables) {
        memo.variables[fld.key] = fld.fix;
        applied++;
      } else {
        left.push(`${f}: frame field ${fld.key} (no fix given)`);
        leftItems.push({ file: f, target_id: null, where: `variables.${fld.key}`, text: fld.value ?? "", problem: fld.problem ?? "" });
      }
    }
    for (const u of check.unsupported ?? []) {
      if (typeof u === "string" || !u.text || typeof u.fix !== "string") {
        const target_id = typeof u === "string" ? seatTarget(u) : u.target_id ?? null;
        left.push(`${f}: ${target_id ?? "frame"} (no fix given)`);
        leftItems.push({ file: f, target_id, where: u.where ?? "", text: typeof u === "string" ? u : u.text ?? "", problem: u.problem ?? "" });
        continue;
      }
      const hit = { n: 0 };
      if (u.target_id) {
        memo.sends.seats = memo.sends.seats.map((s) => (s.target_id === u.target_id ? replaceIn(s, u.text, u.fix, hit) : s));
      } else {
        const { sends, ...frame } = memo;
        const { seats, ...frameSends } = sends;
        const fixed = replaceIn({ ...frame, sends: frameSends }, u.text, u.fix, hit);
        memo = { ...fixed, sends: { ...fixed.sends, seats } };
      }
      // The checker may name the wrong place: look for the words anywhere in the memo before giving up.
      if (!hit.n) memo = replaceIn(memo, u.text, u.fix, hit);
      if (hit.n) applied++;
      else {
        left.push(`${f}: ${u.target_id ?? "frame"} "${u.text.slice(0, 60)}"`);
        leftItems.push({ file: f, target_id: u.target_id ?? null, where: u.where ?? "", text: u.text, problem: `${u.problem ?? ""} (suggested: ${u.fix})` });
      }
    }
  }
  writeFileSync(join(dir, "draft.json"), JSON.stringify(memo, null, 1));
  writeFileSync(join(dir, "fix-left.json"), JSON.stringify(leftItems, null, 1));
  console.log(`fix: ${applied} applied${left.length ? `; NOT applied (send to a writer): ${left.join("; ")}` : ""}`);
}

if (values.save || values.send) {
  let verdicts;
  if (values.verdicts) {
    verdicts = JSON.parse(readFileSync(values.verdicts, "utf8"));
  } else {
    const byFact = new Map();
    for (const f of checkFiles()) for (const v of read(f).verdicts ?? []) byFact.set(v.fact_id, v);
    verdicts = [...byFact.values()];
  }
  const cited = new Map();
  for (const id of memo.cited_fact_ids ?? []) cited.set(id, "frame");
  for (const s of memo.sends?.seats ?? []) for (const id of s.cited_fact_ids ?? []) cited.set(id, s.target_id);
  const got = new Map(verdicts.map((v) => [v.fact_id, v]));
  const failed = [...cited].filter(([id]) => got.get(id)?.verdict === "failed");
  const unchecked = [...cited].filter(([id]) => !got.has(id));
  if (failed.length || unchecked.length) {
    const name = (t) => (t === "frame" ? "frame" : memo.sends.seats.find((s) => s.target_id === t)?.map_label ?? t);
    if (failed.length) console.log(`FAILED facts (redo these parts): ${[...new Set(failed.map(([, t]) => name(t)))].join(", ")} [${failed.map(([id]) => id).join(", ")}]`);
    if (unchecked.length) console.log(`no verdict for cited facts: ${unchecked.map(([id, t]) => `${id} (${name(t)})`).join(", ")}`);
    process.exit(2);
  }
  // A failed fact no longer cited (its seat was dropped or rewritten) is left out: Telltale blocks on a new failure.
  verdicts = verdicts.filter((v) => v.verdict !== "failed");
  const lead = read("unwritten.json");
  const { sends, ...rest } = memo;
  const { dropped: _x, fit: _f, ...cleanSends } = sends;
  const payload = { lead_id: lead.lead_id, ...rest, gift_ideas: [], sends: cleanSends, checker_report: { verdicts } };
  writeFileSync(join(dir, "save-memo.json"), JSON.stringify(payload));
  console.log(`save-memo.json: ${cleanSends.seats.length} seats, ${verdicts.length} verdicts`);
}

if (values.send) {
  const r = spawnSync(process.execPath, [join(dirname(fileURLToPath(import.meta.url)), "telltale.mjs"), "save_memo",
    "--args", join(dir, "save-memo.json"), "--out", join(dir, "save-out.json"), "--pick", "memo_id,status,page_url,doc_url"],
  { encoding: "utf8" });
  process.stdout.write(r.stdout || r.stderr);
  process.exit(r.status ?? 1);
}
