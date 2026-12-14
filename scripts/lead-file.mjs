#!/usr/bin/env node
/**
 * Lead files for Telltale's MCP import (no dependencies; CSV and TSV only, save .xlsx as CSV first).
 *
 *   node scripts/lead-file.mjs peek inbox/<file>            header, row count, 3 sample rows
 *   node scripts/lead-file.mjs chunk inbox/<file> [size]    sha256 and chunk files of <size> rows (default 100)
 *                                                           in inbox/.chunks/<file>/, one JSON array of rows each,
 *                                                           ready for Telltale import_leads (rows, chunk_index,
 *                                                           chunk_total, sha256, file_name)
 */
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { basename, extname, join } from "node:path";

const [cmd, file, sizeArg] = process.argv.slice(2);
if (!cmd || !file || !["peek", "chunk"].includes(cmd)) {
  console.error("Usage: node scripts/lead-file.mjs peek|chunk inbox/<file> [rows per chunk]");
  process.exit(1);
}
const ext = extname(file).toLowerCase();
if (ext !== ".csv" && ext !== ".tsv") {
  console.error(`${ext || "This file"} is not supported here: save it as CSV, then run again.`);
  process.exit(1);
}
const bytes = readFileSync(file);
const text = bytes.toString("utf8").replace(/^﻿/, "");
const sep = ext === ".tsv" ? "\t" : ",";

/** RFC 4180 rows: quoted fields may hold separators, quotes ("") and line breaks. */
function parse(src) {
  const rows = [];
  let row = [];
  let field = "";
  let quoted = false;
  for (let i = 0; i < src.length; i++) {
    const c = src[i];
    if (quoted) {
      if (c === '"' && src[i + 1] === '"') {
        field += '"';
        i++;
      } else if (c === '"') quoted = false;
      else field += c;
    } else if (c === '"') quoted = true;
    else if (c === sep) {
      row.push(field);
      field = "";
    } else if (c === "\n" || c === "\r") {
      if (c === "\r" && src[i + 1] === "\n") i++;
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
    } else field += c;
  }
  if (field !== "" || row.length) {
    row.push(field);
    rows.push(row);
  }
  return rows.filter((r) => r.some((v) => v.trim() !== ""));
}

const [header = [], ...body] = parse(text);
const records = body.map((r) => Object.fromEntries(header.map((h, i) => [h, (r[i] ?? "").trim()])));

if (cmd === "peek") {
  console.log(JSON.stringify({ file: basename(file), columns: header, rows: records.length, sample: records.slice(0, 3) }, null, 2));
  process.exit(0);
}

const size = Math.max(1, Math.min(500, Number(sizeArg) || 100));
const sha256 = createHash("sha256").update(bytes).digest("hex");
const dir = join("inbox", ".chunks", basename(file));
rmSync(dir, { recursive: true, force: true });
mkdirSync(dir, { recursive: true });
const total = Math.max(1, Math.ceil(records.length / size));
for (let i = 0; i < total; i++) {
  writeFileSync(join(dir, `${i}.json`), JSON.stringify(records.slice(i * size, (i + 1) * size)));
}
console.log(JSON.stringify({ file_name: basename(file), sha256, rows: records.length, chunk_total: total, chunks_dir: dir }));
