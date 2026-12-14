/**
 * The vault's gate (graph-spec.md). No dependencies, so Node runs it directly (type stripping) and hooks stay fast.
 *
 *   node scripts/kb.ts check                 every note's frontmatter, body and links; links in AGENTS.md, MEMORY.md, .claude/;
 *                                 home.md current. Exit 1 on any error.
 *   node scripts/kb.ts index                 regenerate home.md
 *   node scripts/kb.ts hook pre   PreToolUse: block hand edits to home.md
 *   node scripts/kb.ts hook post  PostToolUse: validate the note just written (exit 2 reports problems)
 */
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, posix, relative } from "node:path";

export type Note = { path: string; text: string };
export type Frontmatter = Record<string, string | string[]>;

const ROOT = join(dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1")), "..");
const NOTE_DIRS = ["rules", "offers"];
const ROOT_NOTES = ["home.md", "graph-spec.md", "pipeline.md"];
/** Files whose links are checked but which carry no frontmatter of their own. */
const LINK_ONLY = ["AGENTS.md", "CLAUDE.md", "MEMORY.md"];
const LINK_DIRS = [".claude/skills", ".claude/agents"];
/** Skills vendored with their own LICENSE (the Obsidian skills) teach wikilinks on purpose: their links are not ours. */
const vendored = (path: string) => {
  const m = /^\.claude\/skills\/([^/]+)\//.exec(path);
  return !!m && existsSync(join(ROOT, ".claude/skills", m[1] ?? "", "LICENSE"));
};
const STATUSES: Record<string, string[]> = {
  rule: ["settled", "open"],
  procedure: ["settled", "open"],
  offer: ["live", "draft"],
  map: ["living"],
};
const REQUIRED = ["id", "type", "status", "summary", "tags", "updated"];
const TYPE_TITLES: Record<string, string> = { procedure: "Procedures", rule: "Rules", offer: "Offers" };

const read = (path: string) => readFileSync(join(ROOT, path), "utf8").replace(/\r\n/g, "\n");
const toPosix = (p: string) => p.replaceAll("\\", "/");

function walk(dir: string): string[] {
  if (!existsSync(join(ROOT, dir))) return [];
  return readdirSync(join(ROOT, dir), { withFileTypes: true }).flatMap((e) => {
    const p = `${dir}/${e.name}`;
    return e.isDirectory() ? walk(p) : e.name.endsWith(".md") ? [p] : [];
  });
}

export const isNotePath = (path: string) =>
  ROOT_NOTES.includes(path) || NOTE_DIRS.some((d) => path.startsWith(`${d}/`) && path.endsWith(".md"));

export function loadNotes(): Note[] {
  const paths = [...ROOT_NOTES.filter((p) => existsSync(join(ROOT, p))), ...NOTE_DIRS.flatMap(walk)];
  return paths.map((path) => ({ path, text: read(path) }));
}

export function parseFrontmatter(text: string): { fm: Frontmatter | null; body: string } {
  const m = /^---\n([\s\S]*?)\n---\n/.exec(text);
  if (!m) return { fm: null, body: text };
  const fm: Frontmatter = {};
  for (const line of (m[1] ?? "").split("\n")) {
    const i = line.indexOf(":");
    if (i < 1) continue;
    let v = line.slice(i + 1).trim();
    const key = line.slice(0, i).trim();
    if (v.startsWith("[") && v.endsWith("]")) {
      fm[key] = v
        .slice(1, -1)
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);
      continue;
    }
    if (/^".*"$/.test(v)) v = v.slice(1, -1).replace(/\\"/g, '"');
    fm[key] = v;
  }
  return { fm, body: text.slice(m[0].length) };
}

/** Text with code spans and fenced blocks blanked, so examples in code are not read as links. */
const withoutCode = (text: string) =>
  text.replace(/```[\s\S]*?```/g, (s) => s.replace(/[^\n]/g, " ")).replace(/`[^`\n]*`/g, (s) => " ".repeat(s.length));

/** Problems with the links in one file: wikilinks, and relative links to files that do not exist. */
export function linkProblems(path: string, text: string, exists: (p: string) => boolean): string[] {
  const out: string[] = [];
  const plain = withoutCode(text);
  for (const m of plain.matchAll(/\[\[([^\]]+)\]\]/g)) out.push(`${path}: wikilink [[${m[1]}]]; use a markdown link`);
  for (const m of plain.matchAll(/\[[^\]]*\]\(([^)\s]+)\)/g)) {
    const href = m[1] ?? "";
    if (/^(https?:|mailto:|#)/.test(href)) continue;
    const file = decodeURIComponent(href.split("#")[0] ?? "");
    if (!file) continue;
    const target = posix.normalize(posix.join(posix.dirname(path), file));
    if (!exists(target)) out.push(`${path}: link to ${href} (${target}) points at nothing`);
  }
  return out;
}

/** Problems with one note's frontmatter and body (graph-spec.md#note-types, #the-body). */
export function noteProblems(note: Note): string[] {
  const out: string[] = [];
  const { fm, body } = parseFrontmatter(note.text);
  const at = (why: string) => out.push(`${note.path}: ${why}`);
  if (!fm) {
    at("no frontmatter");
    return out;
  }
  for (const k of REQUIRED) if (fm[k] === undefined || fm[k] === "") at(`missing ${k}`);
  const stem = posix.basename(note.path, ".md");
  const type = String(fm.type ?? "");
  if (fm.id && fm.id !== stem) at(`id "${fm.id}" must equal the file name "${stem}"`);
  if (type && !STATUSES[type]) at(`unknown type "${type}" (${Object.keys(STATUSES).join(", ")})`);
  if (type && STATUSES[type] && !STATUSES[type].includes(String(fm.status)))
    at(`status "${fm.status}" is not one of ${STATUSES[type].join(", ")} for a ${type}`);
  if (type === "offer" && !note.path.startsWith("offers/")) at("an offer lives in offers/");
  if (type === "rule" && note.path.startsWith("offers/")) at("a rule does not live in offers/");
  if (type === "offer" && !["reader", "sends"].includes(String(fm.memo_format)))
    at("an offer needs memo_format: reader or sends");
  if (typeof fm.summary === "string" && fm.summary.length > 120)
    at(`summary is ${fm.summary.length} characters (max 120)`);
  if (fm.tags !== undefined && !Array.isArray(fm.tags)) at("tags must be an inline list, e.g. [memo, voice]");
  const updated = String(fm.updated ?? "");
  if (updated && !/^\d{4}-\d{2}-\d{2}$/.test(updated) && !(type === "map" && updated === "generated"))
    at(`updated "${updated}" must be YYYY-MM-DD`);
  const lines = body.split("\n").filter((l) => l.trim());
  if (!/^# \S/.test(lines[0] ?? "")) at("the body starts with a # title");
  if (!/^Answers: \*.+\*$/.test(lines[1] ?? "")) at("the line after the title is: Answers: *<question>*");
  return out;
}

/** home.md: the entry map, built from every note's frontmatter. */
export function renderHome(notes: Note[]): string {
  const rows = notes
    .filter((n) => n.path !== "home.md")
    .map((n) => ({ path: n.path, fm: parseFrontmatter(n.text).fm ?? {} }))
    .sort((a, b) => a.path.localeCompare(b.path));
  const group = (type: string) =>
    rows
      .filter((r) => r.fm.type === type)
      .map((r) => {
        const extra = r.fm.memo_format ? ` · ${r.fm.memo_format}` : "";
        const open = r.fm.status === "open" || r.fm.status === "draft" ? ` · **${r.fm.status}**` : "";
        return `- [${r.fm.id}](${r.path}): ${r.fm.summary}${extra}${open}`;
      });
  const sections = Object.entries(TYPE_TITLES)
    .map(([type, title]) => ({ title, lines: group(type) }))
    .filter((s) => s.lines.length)
    .map((s) => `## ${s.title}\n\n${s.lines.join("\n")}`);
  const offers = rows.filter((r) => r.fm.type === "offer").length;
  const rules = rows.filter((r) => r.fm.type === "rule").length;
  return `---
id: home
type: map
status: living
summary: "Entry map: where to start, every rule and offer brief, and how the pipeline runs. Generated."
tags: [map]
updated: generated
---

# Telltale

Answers: *where do I start in this vault?*

${offers} offer briefs · ${rules} rules. Generated by \`node scripts/kb.ts index\`; never edit by hand.

- [AGENTS.md](AGENTS.md): what to read for each task
- [MEMORY.md](MEMORY.md): what we have decided, with sources
- [Graph spec](graph-spec.md): what every note must contain
- [The pipeline](pipeline.md): GetLeads to Instantly, step by step
- [All notes as a table](knowledge.base)

${sections.join("\n\n")}
`;
}

export function checkVault(): string[] {
  const notes = loadNotes();
  const exists = (p: string) => existsSync(join(ROOT, p));
  const out = notes.flatMap((n) => [...noteProblems(n), ...linkProblems(n.path, n.text, exists)]);
  const ids = new Map<string, string>();
  for (const n of notes) {
    const id = String(parseFrontmatter(n.text).fm?.id ?? "");
    const prev = ids.get(id);
    if (id && prev) out.push(`${n.path}: id "${id}" is also used by ${prev}`);
    ids.set(id, n.path);
  }
  const linkFiles = [...LINK_ONLY.filter(exists), ...LINK_DIRS.flatMap(walk).filter((p) => !vendored(p))];
  for (const p of linkFiles) out.push(...linkProblems(p, read(p), exists));
  const home = exists("home.md") ? read("home.md") : "";
  if (home !== renderHome(notes)) out.push("home.md is out of date: run node scripts/kb.ts index");
  return out;
}

function hook(mode: string) {
  let input: { tool_input?: { file_path?: string } } = {};
  try {
    input = JSON.parse(readFileSync(0, "utf8") || "{}");
  } catch {
    return;
  }
  const file = input.tool_input?.file_path;
  if (!file) return;
  const root = process.env.CLAUDE_PROJECT_DIR ?? ROOT;
  const path = toPosix(relative(root.toLowerCase(), file.toLowerCase()));
  const real = toPosix(relative(root, file));
  if (path.startsWith("..")) return;
  if (mode === "pre" && path === "home.md") {
    process.stderr.write("home.md is generated: edit the notes, then run node scripts/kb.ts index.\n");
    process.exit(2);
  }
  if (mode !== "post") return;
  const exists = (p: string) => existsSync(join(ROOT, p));
  const problems = isNotePath(real)
    ? [...noteProblems({ path: real, text: read(real) }), ...linkProblems(real, read(real), exists)]
    : LINK_ONLY.includes(real) || (LINK_DIRS.some((d) => real.startsWith(`${d}/`)) && !vendored(real))
      ? linkProblems(real, read(real), exists)
      : [];
  if (isNotePath(real)) problems.push("(then run node scripts/kb.ts index so home.md lists it)");
  if (problems.length > (isNotePath(real) ? 1 : 0)) {
    process.stderr.write(`${problems.join("\n")}\nSee graph-spec.md.\n`);
    process.exit(2);
  }
}

function main(args: string[]) {
  const [cmd, mode] = args;
  if (cmd === "hook") {
    try {
      hook(mode ?? "");
    } catch (e) {
      // A broken hook must never be what stops the work.
      process.stdout.write(`kb hook skipped: ${e instanceof Error ? e.message : String(e)}\n`);
    }
    return;
  }
  if (cmd === "index") {
    writeFileSync(join(ROOT, "home.md"), renderHome(loadNotes()));
    console.log("home.md written");
    return;
  }
  const problems = checkVault();
  for (const p of problems) console.log(`error ${p}`);
  console.log(`${loadNotes().length} notes: ${problems.length} error(s)`);
  process.exit(problems.length ? 1 : 0);
}

if (toPosix(process.argv[1] ?? "").endsWith("scripts/kb.ts")) main(process.argv.slice(2));
