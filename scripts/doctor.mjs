#!/usr/bin/env node
/**
 * Checks this machine for what the Telltale harness needs (SETUP.md) and prints what is missing and how to fix it.
 * It installs nothing and sends nothing but one GET to the Telltale app.
 *
 *   node scripts/doctor.mjs
 *
 * Connectors (Telltale-web MCP, GetLeads, Instantly, Claude in Chrome) live in claude.ai and cannot be
 * seen from here: /setup checks them from Claude Code.
 */
import { execSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const APP = (process.env.TELLTALE_URL ?? "https://telltale-web.vercel.app").replace(/\/+$/, "");

/** The first line a command prints, or null when it is not installed. */
function version(cmd, args = ["--version"]) {
  try {
    const out = execSync([cmd, ...args].join(" "), { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
    return out.trim().split(/\r?\n/)[0] ?? "";
  } catch {
    return null;
  }
}

const atLeast = (v, min) => {
  const [a = 0, b = 0] = v.replace(/^v/, "").split(".").map(Number);
  return a > min[0] || (a === min[0] && b >= min[1]);
};

const checks = [];
const check = (name, required, ok, detail, fix) => checks.push({ name, required, ok, detail, fix });

const node = process.version;
check("Node.js 22.18+", true, atLeast(node, [22, 18]), node, "Install Node.js 24 LTS from https://nodejs.org");

const git = version("git");
check("git", true, git !== null, git ?? "not found", "Install Git (on Windows: Git for Windows, which Claude Code uses as its shell)");

const defuddle = version("defuddle");
check("defuddle CLI", true, defuddle !== null, defuddle ?? "not found", "npm install -g defuddle");

const uv = version("uv");
check("uv (runs Python for PDFs)", true, uv !== null, uv ?? "not found", "Install uv: https://docs.astral.sh/uv/getting-started/installation/");

const python = version("python") ?? version("python3");
check("Python 3", false, python !== null, python ?? "not found (uv can install one: uv python install)", "uv python install 3.12");

const gh = version("gh");
check("GitHub CLI", false, gh !== null, gh ?? "not found", "Install from https://cli.github.com (optional)");

const playwright = existsSync(join(ROOT, "node_modules", "playwright"));
check("Playwright (page shots)", false, playwright, playwright ? "installed" : "not installed", "npm install && npx playwright install chromium");

const pdf = join(ROOT, "reference", "danilo-v16-proposal.pdf");
check("v16 reference PDF", true, existsSync(pdf), existsSync(pdf) ? "reference/danilo-v16-proposal.pdf" : "missing", "git pull (it is part of the harness)");

const genFile = join(ROOT, ".telltale", "image-generator.txt");
const gen = existsSync(genFile) ? readFileSync(genFile, "utf8").trim() : null;
check("Image generator choice", false, Boolean(gen), gen ?? "not chosen yet", "/images asks once, or write `BytePlus, Seedream 5.0 flash` to .telltale/image-generator.txt");

check(
  "ARK_API_KEY",
  false,
  Boolean(process.env.ARK_API_KEY),
  process.env.ARK_API_KEY ? "set in the shell" : "not set",
  "Needed to make pictures (BytePlus Seedream 5.0 flash): ask John, put it in your shell profile (never in this folder)",
);

check(
  "TELLTALE_MCP_TOKEN",
  false,
  Boolean(process.env.TELLTALE_MCP_TOKEN),
  process.env.TELLTALE_MCP_TOKEN ? "set in the shell" : "not set",
  "Only for uploading image files from disk: ask John, put it in your shell profile (never in this folder)",
);

let app = "unreachable";
let appOk = false;
try {
  const res = await fetch(APP, { method: "GET", redirect: "manual", signal: AbortSignal.timeout(10_000) });
  appOk = res.status < 500;
  app = `${APP} answered ${res.status}`;
} catch (e) {
  app = `${APP}: ${e instanceof Error ? e.message : String(e)}`;
}
check("Telltale app", true, appOk, app, "Check your connection, or ask John whether the deployment is down");

const pad = Math.max(...checks.map((c) => c.name.length));
let missing = 0;
for (const c of checks) {
  const mark = c.ok ? "OK  " : c.required ? "FIX " : "--  ";
  if (!c.ok && c.required) missing++;
  console.log(`${mark} ${c.name.padEnd(pad)}  ${c.detail}`);
  if (!c.ok) console.log(`${" ".repeat(pad + 7)}→ ${c.fix}`);
}
console.log(
  missing
    ? `\n${missing} required item(s) to fix. Connectors are checked from Claude Code: type /setup.`
    : "\nEverything required is here. Connectors are checked from Claude Code: type /setup.",
);
process.exit(missing ? 1 : 0);
