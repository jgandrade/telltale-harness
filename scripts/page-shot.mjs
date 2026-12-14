#!/usr/bin/env node
/**
 * A full-page screenshot of a Telltale memo page (or any public page), to check how a memo looks before it ships.
 * Needs Playwright: `npm install && npx playwright install chromium`.
 *
 *   node scripts/page-shot.mjs <url> [out.png] [--width 1280] [--mobile]
 *
 * Saves to inbox/shots/<slug>.png by default (inbox/ is never committed) and prints the path.
 */
import { mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: { width: { type: "string" }, mobile: { type: "boolean" } },
});
const [url, outArg] = positionals;
if (!url || !/^https?:\/\//.test(url)) {
  console.error("Usage: node scripts/page-shot.mjs <url> [out.png] [--width 1280] [--mobile]");
  process.exit(1);
}

let chromium;
try {
  ({ chromium } = await import("playwright"));
} catch {
  console.error("Playwright is not installed: run `npm install && npx playwright install chromium`.");
  process.exit(1);
}

const slug = new URL(url).pathname.split("/").filter(Boolean).pop() ?? "page";
const out = outArg ?? join(ROOT, "inbox", "shots", `${slug}${values.mobile ? "-mobile" : ""}.png`);
mkdirSync(dirname(out), { recursive: true });

const browser = await chromium.launch();
try {
  const width = values.mobile ? 390 : Number(values.width ?? 1280);
  const page = await browser.newPage({ viewport: { width, height: 900 }, deviceScaleFactor: values.mobile ? 3 : 1 });
  await page.goto(url, { waitUntil: "networkidle", timeout: 60_000 });
  await page.screenshot({ path: out, fullPage: true });
  console.log(out);
} finally {
  await browser.close();
}
