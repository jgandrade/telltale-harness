#!/usr/bin/env node
/**
 * Generates and uploads a list of memo pictures without an AI in the loop. Reads a jobs file:
 *
 *   [{ "memo": "<memo id>", "gift": 3, "prompt": "<text>" | "prompt_file": "<path>", "out": "<path.jpg>",
 *      "upload": true }]
 *
 *   node scripts/image-batch.mjs --jobs <jobs.json> [--parallel 4] [--only 3,303] [--no-upload]
 *
 * For each job: writes the prompt to <out>.txt, runs scripts/image-generate.mjs, then (unless "upload": false or
 * --no-upload) scripts/memo-image.mjs. Cards (gift 300+) are uploaded too: they follow rules/card-image.md (4 short
 * lines), which come out right without a read-back. Prints one line per job and writes
 * <jobs>.result.json. Needs ARK_API_KEY and TELLTALE_MCP_TOKEN in the shell.
 */
import { readFile, writeFile } from "node:fs/promises";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { parseArgs } from "node:util";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const run = promisify(execFile);
const here = dirname(fileURLToPath(import.meta.url));
const { values } = parseArgs({
  options: {
    jobs: { type: "string" },
    parallel: { type: "string" },
    only: { type: "string" },
    "no-upload": { type: "boolean" },
  },
});
if (!values.jobs) {
  console.error("Usage: node scripts/image-batch.mjs --jobs <jobs.json> [--parallel 4] [--only 3,303] [--no-upload]");
  process.exit(1);
}
let jobs = JSON.parse(await readFile(values.jobs, "utf8"));
if (values.only) {
  const keep = new Set(values.only.split(",").map(Number));
  jobs = jobs.filter((j) => keep.has(Number(j.gift)));
}
const results = [];
async function one(job) {
  const tag = `${job.memo.slice(0, 8)} #${job.gift}`;
  try {
    let promptFile = job.prompt_file;
    if (!promptFile) {
      promptFile = `${job.out}.txt`;
      await writeFile(promptFile, job.prompt);
    }
    await run("node", [join(here, "image-generate.mjs"), "--prompt-file", promptFile, "--out", job.out], {
      maxBuffer: 1 << 20,
    });
    const isCard = Number(job.gift) >= 300;
    const upload = !values["no-upload"] && (job.upload ?? true);
    let url = null;
    if (upload) {
      const { stdout } = await run("node", [
        join(here, "memo-image.mjs"), "--memo", job.memo, "--gift", String(job.gift), "--file", job.out,
      ]);
      url = stdout.trim();
    }
    results.push({ ...job, ok: true, uploaded: upload, url });
    console.log(`${tag}: ok${upload ? " uploaded" : isCard ? " made (check the words, then upload)" : " made"}`);
  } catch (e) {
    results.push({ ...job, ok: false, error: String(e.stderr || e.message).slice(0, 300) });
    console.log(`${tag}: FAILED ${String(e.stderr || e.message).split("\n")[0].slice(0, 160)}`);
  }
}
const width = Number(values.parallel ?? 4);
const queue = [...jobs];
await Promise.all(Array.from({ length: width }, async () => {
  while (queue.length) await one(queue.shift());
}));
await writeFile(`${values.jobs}.result.json`, JSON.stringify(results, null, 2));
const bad = results.filter((r) => !r.ok).length;
console.log(`${results.length - bad} of ${results.length} done${bad ? `, ${bad} failed` : ""}.`);
