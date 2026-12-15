#!/usr/bin/env node
/**
 * Runs research and writing (and, as its own later run with --pictures, the pictures) for many leads as a series of small, fresh Claude Code sessions ("waves"), so no
 * conversation grows big (a step re-reads the whole conversation, so one long session costs far more than several
 * short ones). Each wave is a headless Sonnet session that does up to --wave leads (default 1: on 2026-12-15 a 3-lead
 * wave of 20-to-30-seat proposals grew to 357K tokens of context and re-read it 173 times) and ends with one RESULT
 * line.
 *
 *   node scripts/run-waves.mjs --offer <offer id> (--folder "<folder name or id>" | --group <group id>)
 *        [--fill <field key,field key>] [--leads 10] [--wave 1] [--parallel 3] [--model sonnet] [--effort medium]
 *        [--retry] [--pictures] [--lead-ids <id,id>] [--note "<text>"] [--dry-run]
 *
 * --group claims only that lead group's leads (list_groups). A claimed lead carries its group's mode:
 *   memo     research and the full memo (proposal). No pictures: they are a separate run the operator starts later;
 *   no_memo  research of the lead's own facts (one target only when the claim says it needs one), then only the
 *            written lines (save_lines): no proposal, no Doc, no pictures.
 * --pictures makes and uploads only the pictures of memos that already exist and lack them (--leads = how many memos),
 *   one memo per wave: no research, no writing. Not with --fill or --retry.
 * --lead-ids finishes exactly these leads, one per wave (--leads is ignored): a researched lead with no memo is written
 *   from its saved research (/write); a memo with a rewrite request is revised (/revise). --note adds the operator's
 *   words to every wave's task. Not with --fill, --retry or --pictures.
 * --retry claims leads marked "No detail" instead of new ones (claim_leads retry: true), to research them again after
 *   a research rule changed. Not with --fill.
 * --fill (needs --group) writes only the given written fields for the group's leads that lack them (a field added
 *   later), from their saved facts: list_missing_fields, then save_variables. No research, no claims, no pictures.
 *
 * The keys (TELLTALE_MCP_TOKEN, ARK_API_KEY) are read from the shell or the Windows user environment and passed to the
 * waves; they are never printed. Waves may not push, remove people, start GetLeads pulls, change groups or campaigns,
 * or spend wallet cash. Writes .telltale/runs/waves-<time>/wave-<n>.json (each wave's result and usage) and prints
 * one line per wave.
 */
import { spawn, execFileSync } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { parseArgs } from "node:util";

const { values: v } = parseArgs({
  options: {
    offer: { type: "string" },
    folder: { type: "string" },
    group: { type: "string" },
    fill: { type: "string" },
    leads: { type: "string", default: "10" },
    wave: { type: "string", default: "1" },
    parallel: { type: "string", default: "3" },
    model: { type: "string", default: "sonnet" },
    effort: { type: "string", default: "medium" },
    retry: { type: "boolean" },
    pictures: { type: "boolean" },
    "lead-ids": { type: "string" },
    note: { type: "string" },
    "dry-run": { type: "boolean" },
  },
});
const fillKeys = (v.fill ?? "").split(",").map((k) => k.trim()).filter(Boolean);
if (!v.offer || (!v.folder && !v.group) || (v.fill !== undefined && (!v.group || fillKeys.length === 0))) {
  console.error('Usage: node scripts/run-waves.mjs --offer <offer id> (--folder "<folder>" | --group <group id>)' +
    " [--fill <field key,field key>] [--leads 10] [--wave 1]\n--fill needs --group and at least one field key.");
  process.exit(1);
}
const filling = fillKeys.length > 0;
const picturing = !!v.pictures;
const leadIds = (v["lead-ids"] ?? "").split(",").map((k) => k.trim()).filter(Boolean);
const named = leadIds.length > 0;
if (named && (fillKeys.length > 0 || v.retry || v.pictures)) {
  console.error("--lead-ids cannot be combined with --fill, --retry or --pictures.");
  process.exit(1);
}
if (picturing && (filling || v.retry)) {
  console.error("--pictures cannot be combined with --fill or --retry.");
  process.exit(1);
}

function userEnv(name) {
  if (process.env[name]) return process.env[name];
  if (process.platform !== "win32") return undefined;
  try {
    return execFileSync("powershell", ["-NoProfile", "-Command", `[Environment]::GetEnvironmentVariable('${name}','User')`])
      .toString()
      .trim() || undefined;
  } catch {
    return undefined;
  }
}
const env = { ...process.env };
for (const k of ["TELLTALE_MCP_TOKEN", "ARK_API_KEY"]) {
  const val = userEnv(k);
  if (val) env[k] = val;
  else console.error(`warning: ${k} is not set; the waves cannot ${k === "ARK_API_KEY" ? "make pictures" : "use the scripts"}.`);
}

const T = "mcp__claude_ai_Telltale-web_MCP__";
const G = "mcp__claude_ai_Getleads_MCP__";
// Research: memo and no-memo waves only. Pictures: only a --pictures run. A fill wave writes from saved facts.
const researchTools = [
  "WebSearch",
  ...["claim_leads", "set_lead_email", "set_lead_attributes", "save_facts", "save_targets", "save_research",
    "mark_no_detail"].map((t) => T + t),
  ...["search_contacts", "count_contacts", "get_available_columns", "get_available_values",
    "getleads_get_emails_from_linkedin_batch", "get_fair_use"].map((t) => G + t),
];
const pictureTools = [
  ...["image-batch", "image-generate", "memo-image"].map((s) => `Bash(node scripts/${s}.mjs *)`),
  ...["list_memos_missing_images", "set_memo_image"].map((t) => T + t),
];
// A fill wave adds lines to memos already saved (save_variables); it never saves a new memo or lines memo.
const newMemoTools = ["save_memo", "save_lines"].map((t) => T + t);
const allowed = [
  "Agent", "Read", "Glob", "Grep", "WebFetch", "Write(/.telltale/runs/**)", "Edit(/.telltale/runs/**)",
  ...["telltale", "agent-result", "proposal-assemble", "usage-audit", "lead-file", "wait-files", "research-save", "proposal-inputs"]
    .map((s) => `Bash(node scripts/${s}.mjs *)`),
  "Bash(node -e *)", "Bash(mkdir *)", "Bash(date *)", "Bash(ls *)",
  ...["list_offers", "list_folders", "list_groups", "list_fields", "get_lead", "list_leads", "list_unwritten",
    "get_email_template", "list_missing_fields", "save_variables", "get_memo", "list_memos", "connection_status",
    "pipeline_stats", "list_facts", "list_seats", "retry_doc"].map((t) => T + t),
  ...(named ? ["list_feedback", "resolve_feedback"].map((t) => T + t) : []),
  ...(picturing ? pictureTools : filling ? [] : [...researchTools, ...newMemoTools]),
];
const blocked = [
  ...["push_leads", "retry_push_batch", "remove_person", "start_sourcing_run", "resume_sourcing_run", "update_offer",
    "create_offer", "save_email_template", "import_email_template", "attach_campaign", "save_groups", "create_folder",
    "archive_folder", "archive_field", "save_field", "request_rewrite", "save_memo_page",
    "create_memo_from_template"].map((t) => T + t),
  ...["verify_emails", "verify_emails_from_csv", "start_email_validation", "export_contacts", "export_companies",
    "create_topup_link", "configure_auto_topup"].map((t) => G + t),
  ...(picturing ? [...researchTools, ...newMemoTools] : filling ? [...researchTools, ...pictureTools, ...newMemoTools] : pictureTools),
];

const stamp = new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19);
const runDir = join(".telltale", "runs", `waves-${stamp}`);
mkdirSync(runDir, { recursive: true });

const where = v.group
  ? `the lead group ${v.group}${v.folder ? ` (folder "${v.folder}")` : ""} of the campaign ${v.offer}` +
    (filling ? "" : ` (pass group_id ${v.group} to claim_leads and list_unwritten)`)
  : `the folder "${v.folder}" of the campaign ${v.offer}`;
const common = [
  `Never push, never remove a person, never start a GetLeads pull, never change a folder's groups or a group's`,
  `campaigns, never spend wallet cash: report those instead.`,
  `Never open, read or review a generated picture (upload it as made), and tell every picture helper the same.`,
  `Run folder: ${runDir}/wave-<n>/ (one subfolder per lead). Give each helper an output file path and start a batch`,
  `in one message. Helpers run in the background: right after starting a batch, run node scripts/wait-files.mjs with`,
  `every output path of the batch (Bash timeout 600000) and do nothing else until it returns. Do not reply to a`,
  `helper's finish notice on its own; wait for the batch. On a timeout, run it again with the missing files.`,
];

function wavePrompt(n, count, skip, memo) {
  const head = `You are wave ${n} of an automatic run started by the operator, with no person watching: never ask a question.` +
    `\nRead AGENTS.md and MEMORY.md in full first (CLAUDE.md says why).`;
  const tail = (result) => [...common.map((l) => l.replace("<n>", String(n))), `End your final message with exactly one line:`, result];
  if (named) {
    return [
      head,
      `Task: finish one lead of ${where}: lead_id ${memo}. Work on this lead only; claim no other lead.`,
      `Look at it first (get_lead, list_unwritten with its folder and group, list_feedback). If it is researched and has no`,
      `memo, write it from its saved research following CLAUDE.md and the /write skill (use only this lead's list_unwritten`,
      `item; no new research). If its memo has a rewrite request, follow the /revise skill for this memo only, applying`,
      `the request's note. Make no picture and take no LinkedIn capture: pictures are a separate run. The operator already`,
      `said yes to writing for this run.`,
      ...(v.note ? [`The operator's note for this run: ${v.note}`] : []),
      ...tail(`RESULT {"done":[{"name":"","company":"","mode":"memo","seats":0,"page_url":"","doc_url":"","lines":{}}],"skipped":[{"name":"","reason":""}],"held":[{"name":"","reason":""}],"no_more_leads":false}`),
    ].join("\n");
  }
  if (picturing) {
    return [
      head,
      `Task: make and upload the pictures of one memo that already exists and lacks them: memo ${memo.memo_id}`,
      `(${memo.name}${memo.company ? `, ${memo.company}` : ""}) of the campaign ${v.offer}${folderId ? `, folder_id ${folderId}` : ""}, following CLAUDE.md and the`,
      `/images skill (with its "keep it cheap" rules). Take its work list from list_memos_missing_images and use only this`,
      `memo's entry. No research, no writing, no new memo, no other memo. The operator already said yes to pictures for this run.`,
      ...tail(`RESULT {"done":[{"memo_id":"","name":"","pictures":0}],"skipped":[{"memo_id":"","name":"","reason":""}],"held":[{"memo_id":"","name":"","reason":""}],"no_more_leads":false}`),
    ].join("\n");
  }
  if (filling) {
    return [
      head,
      `Task: fill the written fields ${fillKeys.join(", ")} for up to ${count} leads of ${where} that lack them, following`,
      `CLAUDE.md and the "Fill a line added later" section of the /write skill (with its "keep it cheap" rules). Call`,
      `list_missing_fields with group_id ${v.group}, keys ${JSON.stringify(fillKeys)} and limit ${Math.min(25, count + skip.length)}.`,
      skip.length ? `Leave out these lead_ids (an earlier wave could not fill them): ${skip.join(", ")}.` : ``,
      `Write only the missing lines, from each lead's saved facts (no research, no new memo, no pictures), fact-check`,
      `the facts the new lines cite, and save each lead with save_variables. A lead whose saved facts cannot carry a`,
      `line goes in "held" with the reason. The operator already said yes to writing these lines for this run.`,
      ...tail(
        `RESULT {"done":[{"lead_id":"","name":"","company":"","filled":["<key>"]}],"skipped":[{"lead_id":"","name":"","reason":""}],"held":[{"lead_id":"","name":"","reason":""}],"no_more_leads":false}`,
      ),
    ].filter(Boolean).join("\n");
  }
  return [
    head,
    `Task: research ${count} leads (each with an email, a LinkedIn URL and at least one fact) from ${where}, then write them,`,
    `following CLAUDE.md and the /research and /write skills (with their "keep it cheap" rules). Make no picture and take no`,
    `LinkedIn capture: pictures are a separate run the operator starts later (skip /write step 8, never follow /images). Each`,
    `claimed lead carries its group's mode. memo: the full memo, as the skills say. no_memo: research`,
    `the lead's own facts (and one target only when claim_leads says needs_targets), then write only its lines and save`,
    `them with save_lines: no proposal, no Doc, no pictures. The operator already said yes to research, GetLeads lookups,`,
    `writing for this run.`,
    ...(v.retry ? [`This is a retry run: call claim_leads with retry: true (and no lead_ids), so it claims leads marked no detail and`,
      `researches them again under the current rules, exactly like new leads. Never claim new leads in this run.`] : []),
    `A lead with no email found is marked no detail ("no email found") and listed in the result; do not remove it.`,
    ...tail(
      `RESULT {"done":[{"name":"","company":"","mode":"memo","seats":0,"page_url":"","doc_url":"","lines":{}}],"skipped":[{"name":"","reason":""}],"held":[{"name":"","reason":""}],"no_more_leads":false}` +
        `\n(For a no_memo lead: mode "no_memo", seats 0, page_url and doc_url "", lines = the saved lines by field key.)`,
    ),
  ].join("\n");
}

function runWave(n, count, skip, memo) {
  return new Promise((resolve) => {
    const args = ["-p", wavePrompt(n, count, skip, memo), "--model", v.model, "--effort", v.effort, "--output-format", "json",
      "--allowedTools", ...allowed, "--disallowedTools", ...blocked];
    if (v["dry-run"]) {
      writeFileSync(join(runDir, `wave-${n}.json`), JSON.stringify({ n, dry: true, args }, null, 2));
      return resolve({ n, dry: true, args });
    }
    // Started directly (no shell), so the prompt's quotes and line breaks reach claude intact.
    const child = spawn(process.env.CLAUDE_BIN || "claude", args, { env, stdio: ["ignore", "pipe", "pipe"] });
    let out = "";
    let err = "";
    child.stdout.on("data", (d) => (out += d));
    child.stderr.on("data", (d) => (err += d));
    child.on("close", (code) => {
      let res = null;
      try {
        res = JSON.parse(out);
      } catch {}
      const text = res?.result ?? out;
      const line = String(text).split("\n").reverse().find((l) => l.startsWith("RESULT "));
      let result = null;
      try {
        result = line ? JSON.parse(line.slice(7)) : null;
      } catch {}
      const record = { n, code, result, cost_usd: res?.total_cost_usd, turns: res?.num_turns, usage: res?.usage,
        session_id: res?.session_id, tail: result ? undefined : String(text).slice(-1500), stderr: err.slice(-800) };
      writeFileSync(join(runDir, `wave-${n}.json`), JSON.stringify(record, null, 2));
      resolve(record);
    });
  });
}

// --pictures: the runner hands each wave one memo, so parallel waves never take the same one.
function tt(tool, args) {
  const out = join(runDir, `${tool}-${Date.now()}.json`);
  execFileSync("node", ["scripts/telltale.mjs", tool, "--json", JSON.stringify(args), "--out", out], { env, stdio: ["ignore", "pipe", "inherit"] });
  return JSON.parse(readFileSync(out, "utf8"));
}
let folderId;
if (picturing && v.folder && !v["dry-run"]) {
  if (/^[0-9a-f-]{36}$/i.test(v.folder)) folderId = v.folder;
  else {
    const hits = tt("list_folders", { offer_id: v.offer }).filter((f) => f.name === v.folder);
    if (hits.length !== 1) {
      console.error(`${hits.length} folders are named "${v.folder}": pass the folder id.`);
      process.exit(1);
    }
    folderId = hits[0].id;
  }
}
let queue = [];
const handed = new Set();
function nextMemo() {
  if (v["dry-run"]) return { memo_id: "<memo id>", name: "<name>", company: null };
  if (!queue.length) {
    const rows = tt("list_memos_missing_images", { offer_id: v.offer, limit: 50, ...(folderId ? { folder_id: folderId } : {}) });
    queue = rows.filter((r) => !handed.has(r.memo_id)).map(({ memo_id, name, company }) => ({ memo_id, name, company }));
  }
  const m = queue.shift();
  if (m) handed.add(m.memo_id);
  return m;
}

const target = named ? leadIds.length : Number(v.leads);
const idQueue = [...leadIds];
const size = Number(v.wave);
const width = Math.max(1, Number(v.parallel));
let done = 0;
let n = 0;
let stop = false;
const all = [];
// Fill waves list the same unfilled leads again, so leads a wave could not fill are left out of the next ones.
const skip = new Set();
const what = (x) => {
  if (picturing) return `${x.name} (${x.pictures ?? 0} pictures)`;
  if (filling) return `${x.name} (filled ${(x.filled ?? []).join(", ") || "nothing"})`;
  if (x.mode === "no_memo") return `${x.name} (lines: ${Object.keys(x.lines ?? {}).join(", ") || "none"})`;
  return `${x.name} (${x.seats} seats)`;
};
// Waves run --parallel at a time. A wave whose people were all skipped or held (no email, no LinkedIn URL, not even a
// company fact, GetLeads down) does not end the run: the next wave claims the next person. The run stops when the
// folder runs out, a wave breaks (no RESULT line), or 5 waves in a row produce nothing.
let inFlight = 0;
let emptyInARow = 0;
async function worker() {
  while (!stop && done + inFlight < target) {
    const count = Math.min(size, target - done - inFlight);
    if (count <= 0) break;
    const memo = named ? idQueue.shift() : picturing ? nextMemo() : undefined;
    if (named && !memo) break;
    if (picturing && !memo) {
      if (!inFlight) console.log("no more memos lacking pictures");
      break;
    }
    const k = ++n;
    inFlight += count;
    const r = await runWave(k, count, [...skip], memo);
    inFlight -= count;
    all.push(r);
    if (r.dry) {
      console.log(`wave ${k}: dry run, ${r.args.length} args`);
      stop = true;
      break;
    }
    const d = r.result?.done ?? [];
    done += d.length;
    for (const x of [...(r.result?.skipped ?? []), ...(r.result?.held ?? [])]) if (x.lead_id) skip.add(x.lead_id);
    const names = d.map(what).join(", ") || "none";
    console.log(`wave ${k}: ${d.length} done [${names}], ${r.result?.skipped?.length ?? "?"} skipped, ${r.result?.held?.length ?? 0} held` +
      `${r.cost_usd != null ? `, $${r.cost_usd.toFixed(2)} equiv` : ""}${r.result ? "" : ` (no RESULT line, exit ${r.code}: see wave-${k}.json)`}`);
    emptyInARow = d.length ? 0 : emptyInARow + 1;
    if (!r.result || r.result.no_more_leads) stop = true;
    else if (!named && !stop && d.length === 0 && (filling || emptyInARow >= 5)) {
      stop = true;
      if (!filling) console.log(`stopping: ${emptyInARow} waves in a row finished nobody (see their skipped and held reasons)`);
    }
  }
}
await Promise.all(Array.from({ length: width }, worker));
writeFileSync(join(runDir, "summary.json"),
  JSON.stringify({ target, done, waves: all.length, group: v.group ?? null, fill: filling ? fillKeys : null }, null, 2));
console.log(`${done} of ${target} ${picturing ? "memos pictured" : `leads ${filling ? "filled" : "done"}`} in ${all.length} wave(s). Details: ${runDir}`);
