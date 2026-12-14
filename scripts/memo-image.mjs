#!/usr/bin/env node
/**
 * Uploads an image file on disk (PNG, JPEG or WebP, at most 4 MB) to one image slot of a Telltale memo. For an image
 * that already has a public https link, use Telltale set_memo_image instead.
 *
 *   node scripts/memo-image.mjs --memo <memo_id> --gift <n> --file <path>
 *
 * Needs TELLTALE_MCP_TOKEN (ask John; keep it in your shell, never in this folder). TELLTALE_URL defaults to
 * https://telltale-web.vercel.app. Prints the image URL.
 */
import { readFile } from "node:fs/promises";
import { extname } from "node:path";
import { parseArgs } from "node:util";

const { values } = parseArgs({ options: { memo: { type: "string" }, gift: { type: "string" }, file: { type: "string" } } });
const token = process.env.TELLTALE_MCP_TOKEN;
if (!values.memo || !values.gift || !values.file) {
  console.error("Usage: node scripts/memo-image.mjs --memo <memo_id> --gift <n> --file <path>");
  process.exit(1);
}
if (!token) {
  console.error("Set TELLTALE_MCP_TOKEN in your shell first (ask John for it).");
  process.exit(1);
}
if (![".png", ".jpg", ".jpeg", ".webp"].includes(extname(values.file).toLowerCase())) {
  console.error("Only PNG, JPEG and WebP files can be uploaded.");
  process.exit(1);
}
const base = (process.env.TELLTALE_URL ?? "https://telltale-web.vercel.app").replace(/\/+$/, "");
const res = await fetch(`${base}/api/memos/${encodeURIComponent(values.memo)}/images/${encodeURIComponent(values.gift)}`, {
  method: "POST",
  headers: { authorization: `Bearer ${token}`, "content-type": "application/octet-stream" },
  body: new Uint8Array(await readFile(values.file)),
});
const body = await res.json().catch(() => ({}));
if (!res.ok || !body.image_url) {
  console.error(`Upload failed (${res.status}): ${body?.error?.message ?? "no details"}`);
  process.exit(1);
}
console.log(body.image_url);
