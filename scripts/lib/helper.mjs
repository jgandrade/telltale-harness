/**
 * Runs one harness helper (researcher, account-picker, memo-writer, seat-writer, object-sourcer, fact-checker) as its
 * own small headless Claude session, with no orchestrating conversation around it. Why (measured 2026-12-16): a wave
 * session that started helpers as subagents re-read a context of 90K to 259K tokens on each of its 70 to 86 turns
 * (11M to 16M tokens a lead, two thirds of the lead's total); a helper started here begins at about 700 tokens
 * (writers, checkers) or 2K (web helpers), gets its notes and input in its first message, and answers once.
 *
 * - The helper's instructions are its agent file (.claude/agents/<agent>.md), passed as the system prompt.
 * - The notes its instructions say to read are put in the message, so it needs no Read tool and no extra step.
 * - Its JSON answer is its reply, saved by this script: no Write tool, so the answer is not re-read by a later step.
 * - `--safe-mode` keeps CLAUDE.md, skills, hooks and connectors out; only a helper that needs GetLeads runs without
 *   it and loads those tools through ToolSearch.
 * The keys are read from the shell or the Windows user environment and never printed.
 */
import { spawn, execFileSync } from "node:child_process";
import { readFileSync, writeFileSync, mkdirSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

export const root = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const G = "mcp__claude_ai_Getleads_MCP__";

export function userEnv(name) {
  if (process.env[name]) return process.env[name];
  if (process.platform !== "win32") return undefined;
  try {
    return execFileSync("powershell", ["-NoProfile", "-Command", `[Environment]::GetEnvironmentVariable('${name}','User')`])
      .toString().trim() || undefined;
  } catch {
    return undefined;
  }
}

/** Calls one Telltale tool and returns its reply (parsed). Throws an Error whose message is the tool's own error. */
let token;
export async function telltale(tool, args = {}) {
  token ??= userEnv("TELLTALE_MCP_TOKEN");
  if (!token) throw new Error("TELLTALE_MCP_TOKEN is not set");
  const base = (process.env.TELLTALE_URL ?? "https://telltale-web.vercel.app").replace(/\/+$/, "");
  let last;
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const res = await fetch(`${base}/api/mcp`, {
        method: "POST",
        headers: { authorization: `Bearer ${token}`, "content-type": "application/json", accept: "application/json, text/event-stream" },
        body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/call", params: { name: tool, arguments: args } }),
      });
      let raw = await res.text();
      if (raw.startsWith("event:") || raw.startsWith("data:")) {
        raw = raw.split("\n").filter((l) => l.startsWith("data:")).map((l) => l.slice(5)).join("");
      }
      if (res.status >= 500) throw Object.assign(new Error(`${tool}: HTTP ${res.status}`), { retry: true });
      const msg = JSON.parse(raw);
      if (msg.error) throw new Error(`${tool}: ${msg.error.message ?? JSON.stringify(msg.error)}`);
      const text = (msg.result?.content ?? []).map((c) => c.text ?? "").join("");
      if (msg.result?.isError) throw new Error(`${tool}: ${text.slice(0, 1500)}`);
      try {
        return JSON.parse(text);
      } catch {
        return text;
      }
    } catch (e) {
      last = e;
      // Only a network failure or a 5xx is tried again: a tool's own refusal is final.
      if (!(e.retry || e.name === "TypeError" || e.name === "SyntaxError")) throw e;
      await new Promise((r) => setTimeout(r, 2000 * (attempt + 1)));
    }
  }
  throw last;
}
export const rows = (x, key) => (Array.isArray(x) ? x : x?.[key] ?? x?.items ?? x?.leads ?? []);

/** The last JSON object or array in a helper's reply (a ```json block or bare). */
export function extractJson(text) {
  const fenced = [...String(text).matchAll(/```(?:json)?\s*([\s\S]*?)```/g)].map((m) => m[1]);
  for (const c of fenced.length ? [...fenced.reverse(), text] : [text]) {
    const s = String(c).trim();
    const start = s.search(/[[{]/);
    if (start < 0) continue;
    for (let end = s.length; end > start; end--) {
      if (!"}]".includes(s[end - 1])) continue;
      try {
        return JSON.parse(s.slice(start, end));
      } catch {}
    }
  }
  return undefined;
}

const agents = new Map();
function agentDef(name) {
  if (agents.has(name)) return agents.get(name);
  const raw = readFileSync(join(root, ".claude", "agents", `${name}.md`), "utf8");
  const m = raw.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n([\s\S]*)$/);
  const front = Object.fromEntries((m?.[1] ?? "").split(/\r?\n/).map((l) => l.match(/^(\w+):\s*(.*)$/)).filter(Boolean).map((x) => [x[1], x[2]]));
  const def = { model: front.model || "sonnet", effort: front.effort || "medium", body: (m?.[2] ?? raw).trim() };
  agents.set(name, def);
  return def;
}
const HEADLESS = `

## How you are run here

You run on your own, with no file tools. Every note your instructions tell you to read is in the message, under
"Notes" (read them there; never try to open a file), and your input is in the message under "Input". Reply with only
the JSON your instructions describe: no words before or after it, no code fence, and no file saved.`;
const notes = new Map();
const note = (p) => notes.get(p) ?? notes.set(p, readFileSync(join(root, p), "utf8").replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n/, "").trim()).get(p);

/** Drops the bookkeeping keys no helper uses, so an input costs fewer tokens and says the same. */
export function slim(v) {
  if (Array.isArray(v)) return v.map(slim);
  if (v && typeof v === "object") {
    return Object.fromEntries(Object.entries(v).filter(([k]) => !["created_at", "updated_at", "prospect_id"].includes(k)).map(([k, x]) => [k, slim(x)]));
  }
  return v;
}

// At most `width` helpers of this process at a time.
let width = 6;
let active = 0;
const waiting = [];
export const setWidth = (n) => (width = Math.max(1, n));
async function slot() {
  if (active >= width) await new Promise((r) => waiting.push(r));
  active++;
}
function release() {
  active--;
  waiting.shift()?.();
}

const ledger = [];
export const usage = () => ledger;
const WEB = ["WebSearch", "WebFetch"];
const GETLEADS = {
  picker: ["get_available_columns", "get_available_values", "count_contacts", "search_contacts"].map((t) => G + t),
  email: [G + "getleads_get_emails_from_linkedin_batch"],
};

/**
 * Runs a helper and returns its JSON answer (also written to `out` when given).
 *   agent    the agent file to use as instructions, or `system` for a one-off instruction text
 *   notes    vault notes to include (paths from the repo root)
 *   brief    what to do, in a few lines
 *   input    the helper's input (an object is sent as compact JSON)
 *   web      give it WebSearch and WebFetch
 *   getleads "picker" or "email": the GetLeads tools it may use (it loads them with ToolSearch)
 *   effort   overrides the agent's effort (a redo runs at "high")
 *   check    (answer) => string | null: a reason the answer is unusable, so it is asked once more
 */
export async function runHelper({ label, agent, system, notes: noteFiles = [], brief, input, web, getleads, effort, out, dir, timeoutMs = 15 * 60_000, check }) {
  const def = agent ? agentDef(agent) : { model: "claude-sonnet-5-5", effort: "medium", body: system };
  mkdirSync(dir, { recursive: true });
  const sysFile = join(dir, `.system-${agent ?? "oneoff"}.md`);
  if (!existsSync(sysFile)) writeFileSync(sysFile, def.body + HEADLESS);
  const tools = [...(web ? WEB : []), ...(getleads ? ["ToolSearch"] : [])];
  const allowed = [...tools, ...(getleads ? GETLEADS[getleads] : [])];
  const parts = [];
  if (noteFiles.length) parts.push("# Notes\n\n" + noteFiles.map((p) => `<note path="${p}">\n${note(p)}\n</note>`).join("\n\n"));
  if (getleads) {
    parts.push(`# Tools\n\nYour GetLeads tools are not loaded yet. First call ToolSearch once with the query "select:${[...GETLEADS[getleads], ...(web ? WEB : [])].join(",")}", then use them. If they do not load, say so in your JSON as your instructions tell you to.`);
  }
  // Each step re-reads everything so far, so a helper that fetches one page per step pays for its context many times
  // over (the account-picker took 56 to 84 steps this way, 1.5M tokens, against 13 to 18 as a subagent).
  if (tools.length) parts.push("# Steps\n\nMake every independent tool call of a step together, in one message: all the pages you want to open at once, all the searches at once. Never one call per step.");
  parts.push(`# Task\n\n${brief}`);
  if (input !== undefined) parts.push(`# Input\n\n${typeof input === "string" ? input : JSON.stringify(input)}`);
  const prompt = parts.join("\n\n");
  const args = ["-p", "--model", def.model, "--effort", effort ?? def.effort, "--output-format", "json", "--no-session-persistence",
    "--system-prompt-file", sysFile, "--tools", tools.join(","),
    ...(getleads ? ["--disable-slash-commands"] : ["--safe-mode"]),
    ...(allowed.length ? ["--allowedTools", ...allowed] : [])];

  const once = (text) => new Promise((resolve) => {
    const started = Date.now();
    const child = spawn(process.env.CLAUDE_BIN || "claude", args, { cwd: root, stdio: ["pipe", "pipe", "pipe"], windowsHide: true });
    let o = "";
    let e = "";
    const timer = setTimeout(() => child.kill(), timeoutMs);
    child.stdout.on("data", (d) => (o += d));
    child.stderr.on("data", (d) => (e += d));
    child.on("error", (err) => (e += String(err)));
    child.on("close", (code) => {
      clearTimeout(timer);
      let res = null;
      try {
        res = JSON.parse(o);
      } catch {}
      const u = res?.usage ?? {};
      ledger.push({
        helper: label, agent: agent ?? "oneoff", at: new Date(started).toISOString(), ms: Date.now() - started, turns: res?.num_turns ?? 0,
        read: (u.input_tokens ?? 0) + (u.cache_creation_input_tokens ?? 0) + (u.cache_read_input_tokens ?? 0),
        out: u.output_tokens ?? 0, cost_usd: res?.total_cost_usd ?? 0,
      });
      resolve({ code, text: res?.result ?? "", failed: !res || res.is_error, err: (e || o).slice(-400) });
    });
    child.stdin.on("error", () => {});
    child.stdin.end(text);
  });

  await slot();
  try {
    let why = "";
    for (let attempt = 0; attempt < 2; attempt++) {
      const r = await once(attempt ? `${prompt}\n\n# Note\n\nYour first answer could not be used (${why}). Answer again with only the complete JSON.` : prompt);
      const data = r.failed ? undefined : extractJson(r.text);
      why = data === undefined ? (r.failed ? `the session failed: ${r.err}` : "it held no JSON") : check?.(data) ?? "";
      if (data !== undefined && !why) {
        if (out) writeFileSync(out, JSON.stringify(data, null, 1));
        return data;
      }
    }
    throw new Error(`${label}: no usable answer (${why.slice(0, 300)})`);
  } finally {
    release();
  }
}

/** Runs the jobs (functions returning promises) and returns their results; a job that throws gives { error }. */
export const all = (jobs) => Promise.all(jobs.map((j) => j().catch((e) => ({ error: String(e.message ?? e) }))));
