#!/usr/bin/env node
/**
 * Makes one picture with BytePlus ModelArk Seedream 5.0 flash and saves it as a JPEG file, ready for
 * scripts/memo-image.mjs. 3:2 (1872 x 1248) by default, with no "AI-generated" watermark.
 *
 *   node scripts/image-generate.mjs --prompt-file <path> --out <path.jpg> [--size 1872x1248]
 *
 * Needs ARK_API_KEY (ask John; keep it in your shell, never in this folder). ARK_MODEL may name an endpoint id
 * (ep-...) instead of the model dola-seedream-5-0-flash-260915. Prints the saved path.
 */
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname } from "node:path";
import { parseArgs } from "node:util";

const { values } = parseArgs({
  options: { "prompt-file": { type: "string" }, out: { type: "string" }, size: { type: "string" } },
});
const key = process.env.ARK_API_KEY;
if (!values["prompt-file"] || !values.out) {
  console.error("Usage: node scripts/image-generate.mjs --prompt-file <path> --out <path.jpg> [--size 1872x1248]");
  process.exit(1);
}
if (!key) {
  console.error("Set ARK_API_KEY in your shell first (ask John for it).");
  process.exit(1);
}
const model = process.env.ARK_MODEL || "dola-seedream-5-0-flash-260915";
const base = (process.env.ARK_BASE_URL ?? "https://ark.ap-southeast.bytepluses.com/api/v3").replace(/\/+$/, "");
const prompt = (await readFile(values["prompt-file"], "utf8")).trim();

const res = await fetch(`${base}/images/generations`, {
  method: "POST",
  headers: { authorization: `Bearer ${key}`, "content-type": "application/json" },
  body: JSON.stringify({
    model,
    prompt,
    size: values.size ?? "1872x1248",
    output_format: "jpeg",
    response_format: "b64_json",
    watermark: false,
  }),
});
const body = await res.json().catch(() => ({}));
const image = body?.data?.[0]?.b64_json;
if (!res.ok || !image) {
  console.error(`Generation failed (${res.status}): ${body?.error?.code ?? ""} ${body?.error?.message ?? "no details"}`);
  process.exit(1);
}
await mkdir(dirname(values.out), { recursive: true });
await writeFile(values.out, Buffer.from(image, "base64"));
console.log(values.out);
