#!/usr/bin/env node
/**
 * Calls one Telltale tool (the same tools as the Telltale-web MCP connector) and writes the full reply to a file, so
 * big payloads and replies never pass through a conversation. Prints one short line.
 *
 *   node scripts/telltale.mjs <tool> [--args <file.json> | --json '<json>'] [--out <file.json>] [--pick a.b,c]
 *
 * --pick prints only those top-level keys (dotted paths allowed) of the reply. Needs TELLTALE_MCP_TOKEN in the shell
 * (never in this folder). TELLTALE_URL defaults to https://telltale-web.vercel.app. Exit code 1 on a tool error.
 */
import { readFile, writeFile, mkdir } from "node:fs/promises";
import { dirname } from "node:path";
import { parseArgs } from "node:util";

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: { args: { type: "string" }, json: { type: "string" }, out: { type: "string" }, pick: { type: "string" } },
});
const tool = positionals[0];
const token = process.env.TELLTALE_MCP_TOKEN;
if (!tool) {
  console.error("Usage: node scripts/telltale.mjs <tool> [--args file.json | --json '{...}'] [--out file.json] [--pick keys]");
  process.exit(1);
}
if (!token) {
  console.error("Set TELLTALE_MCP_TOKEN in your shell first.");
  process.exit(1);
}
const args = values.args ? JSON.parse(await readFile(values.args, "utf8")) : values.json ? JSON.parse(values.json) : {};
const base = (process.env.TELLTALE_URL ?? "https://telltale-web.vercel.app").replace(/\/+$/, "");
const res = await fetch(`${base}/api/mcp`, {
  method: "POST",
  headers: {
    authorization: `Bearer ${token}`,
    "content-type": "application/json",
    accept: "application/json, text/event-stream",
  },
  body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/call", params: { name: tool, arguments: args } }),
});
let raw = await res.text();
if (raw.startsWith("event:") || raw.startsWith("data:")) {
  raw = raw.split("\n").filter((l) => l.startsWith("data:")).map((l) => l.slice(5)).join("");
}
let msg;
try {
  msg = JSON.parse(raw);
} catch {
  console.error(`${tool}: HTTP ${res.status}, unreadable reply: ${raw.slice(0, 200)}`);
  process.exit(1);
}
if (msg.error) {
  console.error(`${tool}: ${msg.error.message ?? JSON.stringify(msg.error)}`);
  process.exit(1);
}
const text = (msg.result?.content ?? []).map((c) => c.text ?? "").join("");
let data;
try {
  data = JSON.parse(text);
} catch {
  data = text;
}
if (values.out) {
  await mkdir(dirname(values.out), { recursive: true });
  await writeFile(values.out, typeof data === "string" ? data : JSON.stringify(data, null, 2));
}
const failed = msg.result?.isError === true;
const get = (o, path) => path.split(".").reduce((v, k) => (v == null ? v : v[k]), o);
let summary;
if (values.pick && data && typeof data === "object") {
  summary = JSON.stringify(Object.fromEntries(values.pick.split(",").map((k) => [k, get(data, k)])));
} else if (Array.isArray(data)) {
  summary = `${data.length} items`;
} else if (data && typeof data === "object") {
  summary = `keys: ${Object.keys(data).join(", ")}`;
} else {
  summary = String(data).slice(0, 300);
}
const line = `${tool}: ${failed ? "ERROR " : "ok "}${summary}${values.out ? ` → ${values.out}` : ""}`;
(failed ? console.error : console.log)(failed ? `${line}\n${String(text).slice(0, 600)}` : line);
process.exit(failed ? 1 : 0);
