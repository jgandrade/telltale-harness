#!/usr/bin/env node
/**
 * Runs research, writing and pictures for many leads as a series of small, fresh Claude Code sessions ("waves"), so no
 * conversation grows big (a step re-reads the whole conversation, so one long session costs far more than several
 * short ones). Each wave is a headless Sonnet session that does up to --wave leads and ends with one RESULT line.
 *
 *   node scripts/run-waves.mjs --offer <offer id> --folder "<folder name or id>" [--leads 10] [--wave 3]
 *        [--parallel 1] [--model sonnet] [--effort medium] [--dry-run]
 *
 * The keys (TELLTALE_MCP_TOKEN, ARK_API_KEY) are read from the shell or the Windows user environment and passed to the
 * waves; they are never printed. Waves may not push, remove people, start GetLeads pulls or spend wallet cash.
 * Writes .telltale/runs/<date>-waves-<time>/wave-<n>.json (each wave's result and usage) and prints one line per wave.
 */
import { spawn, execFileSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { parseArgs } from "node:util";

const { values: v } = parseArgs({
  options: {
    offer: { type: "string" },
    folder: { type: "string" },
    leads: { type: "string", default: "10" },
    wave: { type: "string", default: "3" },
    parallel: { type: "string", default: "1" },
    model: { type: "string", default: "sonnet" },
    effort: { type: "string", default: "medium" },
    "dry-run": { type: "boolean" },
  },
});
if (!v.offer || !v.folder) {
  console.error('Usage: node scripts/run-waves.mjs --offer <offer id> --folder "<folder>" [--leads 10] [--wave 3]');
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
const allowed = [
  "Agent", "Read", "Glob", "Grep", "WebSearch", "WebFetch", "Write(/.telltale/runs/**)", "Edit(/.telltale/runs/**)",
  ...["telltale", "agent-result", "proposal-assemble", "image-batch", "image-generate", "memo-image", "usage-audit", "lead-file"]
    .map((s) => `Bash(node scripts/${s}.mjs *)`),
  "Bash(node -e *)", "Bash(mkdir *)", "Bash(date *)", "Bash(ls *)",
  ...["list_offers", "list_folders", "list_fields", "claim_leads", "get_lead", "list_leads", "set_lead_email",
    "set_lead_attributes", "save_facts", "save_targets", "save_research", "mark_no_detail", "list_unwritten",
    "get_email_template", "save_memo", "get_memo", "list_memos", "list_memos_missing_images", "set_memo_image",
    "retry_doc", "connection_status", "pipeline_stats", "list_facts", "list_seats"].map((t) => T + t),
  ...["search_contacts", "count_contacts", "get_available_columns", "get_available_values",
    "getleads_get_emails_from_linkedin_batch", "get_fair_use"].map((t) => G + t),
];
const blocked = [
  ...["push_leads", "retry_push_batch", "remove_person", "start_sourcing_run", "resume_sourcing_run", "update_offer",
    "create_offer", "save_email_template", "import_email_template", "archive_folder", "archive_field", "save_field",
    "request_rewrite"].map((t) => T + t),
  ...["verify_emails", "verify_emails_from_csv", "start_email_validation", "export_contacts", "export_companies",
    "create_topup_link", "configure_auto_topup"].map((t) => G + t),
  "mcp__claude-in-chrome__*",
];

const stamp = new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19);
const runDir = join(".telltale", "runs", `waves-${stamp}`);
mkdirSync(runDir, { recursive: true });

function wavePrompt(n, count) {
  return [
    `You are wave ${n} of an automatic run started by the operator, with no person watching: never ask a question.`,
    `Task: research ${count} leads that pass the checks from the folder "${v.folder}" of the campaign ${v.offer}, then write`,
    `their memos and make their pictures, following CLAUDE.md and the /research, /write and /images skills (with their`,
    `"keep it cheap" rules). The operator already said yes to research, GetLeads lookups, writing and pictures for this run.`,
    `Never push, never remove a person, never start a GetLeads pull, never spend wallet cash: report those instead.`,
    `A lead with no email found is marked no detail ("no email found") and listed in the result; do not remove it.`,
    `Run folder: ${runDir}/wave-${n}/ (one subfolder per lead). Start helpers in the foreground (several in one message`,
    `for parallel work), never in the background, and give each an output file path.`,
    `End your final message with exactly one line:`,
    `RESULT {"done":[{"name":"","company":"","seats":0,"page_url":"","doc_url":"","fit":""}],"skipped":[{"name":"","reason":""}],"held":[{"name":"","reason":""}],"no_more_leads":false}`,
  ].join("\n");
}

function runWave(n, count) {
  return new Promise((resolve) => {
    const args = ["-p", wavePrompt(n, count), "--model", v.model, "--effort", v.effort, "--output-format", "json",
      "--allowedTools", ...allowed, "--disallowedTools", ...blocked];
    if (v["dry-run"]) return resolve({ n, dry: true, args });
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

const target = Number(v.leads);
const size = Number(v.wave);
const width = Math.max(1, Number(v.parallel));
let done = 0;
let n = 0;
let stop = false;
const all = [];
async function worker() {
  while (!stop && done < target) {
    const count = Math.min(size, target - done);
    if (count <= 0) break;
    const k = ++n;
    const r = await runWave(k, count);
    all.push(r);
    if (r.dry) {
      console.log(`wave ${k}: dry run, ${r.args.length} args`);
      stop = true;
      break;
    }
    const d = r.result?.done ?? [];
    done += d.length;
    const names = d.map((x) => `${x.name} (${x.seats} seats)`).join(", ") || "none";
    console.log(`wave ${k}: ${d.length} done [${names}], ${r.result?.skipped?.length ?? "?"} skipped, ${r.result?.held?.length ?? 0} held` +
      `${r.cost_usd != null ? `, $${r.cost_usd.toFixed(2)} equiv` : ""}${r.result ? "" : ` (no RESULT line, exit ${r.code}: see wave-${k}.json)`}`);
    if (!r.result || r.result.no_more_leads || d.length === 0) stop = true;
  }
}
await Promise.all(Array.from({ length: width }, worker));
writeFileSync(join(runDir, "summary.json"), JSON.stringify({ target, done, waves: all.length }, null, 2));
console.log(`${done} of ${target} leads done in ${all.length} wave(s). Details: ${runDir}`);
