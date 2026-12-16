#!/usr/bin/env node
/**
 * Researches and writes ONE lead from start to finish with no orchestrating conversation: this script claims the
 * lead, starts each helper as its own small headless session (scripts/lib/helper.mjs), does every mechanical step
 * itself (inputs, saves, assembly, applying the fact-checker's fixes) and ends with one RESULT line. It follows the
 * /research and /write skills step for step; the helpers, their instructions, the rules and the effort levels are the
 * same. No pictures, no push, no removal, no GetLeads pull, no wallet spend.
 *
 *   node scripts/lead-run.mjs --offer <offer id> (--folder <folder id or name> | --group <group id> | --lead <lead id>)
 *        --dir <run folder> [--retry] [--helpers 6]
 *
 * A proposal (`sends`) lead:  researcher → account-picker → one researcher per target → facts check (claims narrowed
 *   to their quotes before anything is saved) → save_research → memo-writer plan → object-sourcers → seat-writers →
 *   fact-checkers (frame, seats) → fixes applied by script → a redo only of what no fix covers → save_memo.
 * A no-memo lead:  researcher (and one target when a line needs one) → facts check → save → memo-writer lines →
 *   fact-checker lines → save_lines.
 * --lead finishes one named lead: a new one is claimed and researched; a researched one with no memo is only written.
 *
 * Prints progress on stderr and, last on stdout, `RESULT {"done":[…],"skipped":[…],"held":[…],"no_more_leads":false}`.
 * Writes <lead folder>/usage.json: the tokens of every helper.
 */
import { spawnSync } from "node:child_process";
import { readFileSync, writeFileSync, mkdirSync, existsSync, readdirSync, copyFileSync } from "node:fs";
import { join } from "node:path";
import { parseArgs } from "node:util";
import { runHelper, telltale, rows, slim, all, usage, setWidth, root, userEnv } from "./lib/helper.mjs";

const { values: v } = parseArgs({
  options: {
    offer: { type: "string" }, folder: { type: "string" }, group: { type: "string" }, lead: { type: "string" },
    dir: { type: "string" }, retry: { type: "boolean" }, helpers: { type: "string", default: "6" },
  },
});
if (!v.offer || !v.dir || (!v.folder && !v.group && !v.lead)) {
  console.error("Usage: node scripts/lead-run.mjs --offer <id> (--folder <id or name> | --group <id> | --lead <lead id>) --dir <run folder>");
  process.exit(1);
}
setWidth(Number(v.helpers));
const today = new Date().toISOString().slice(0, 10);
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const log = (m) => console.error(`  ${m}`);
const result = { done: [], skipped: [], held: [], no_more_leads: false };
let dir = v.dir;
let who = "";

const R = {
  campaign: "rules/proposal-campaign.md", voice: "rules/proposal-voice.md", parts: "rules/proposal-parts.md",
  seat: "rules/proposal-seat.md", lessons: "rules/lessons-writing.md", craft: ".claude/skills/proposal-copywriting/SKILL.md",
  memoVoice: "rules/memo-voice.md", lines: "rules/email-lines.md",
};
const read = (f) => JSON.parse(readFileSync(join(dir, f), "utf8"));
const write = (f, x) => writeFileSync(join(dir, f), JSON.stringify(x, null, 1));
const script = (name, ...args) => {
  const r = spawnSync(process.execPath, [join(root, "scripts", name), ...args], { cwd: root, encoding: "utf8", env: { ...process.env, TELLTALE_MCP_TOKEN: userEnv("TELLTALE_MCP_TOKEN") ?? "" } });
  const text = `${r.stdout ?? ""}${r.stderr ?? ""}`.trim();
  if (text) log(text.split("\n").join("\n  "));
  return { code: r.status ?? 1, text };
};
function finish() {
  const u = usage();
  const total = u.reduce((a, x) => ({ helpers: a.helpers + 1, turns: a.turns + x.turns, read: a.read + x.read, out: a.out + x.out, cost_usd: a.cost_usd + x.cost_usd }),
    { helpers: 0, turns: 0, read: 0, out: 0, cost_usd: 0 });
  const by = {};
  for (const x of u) {
    const b = (by[x.agent] ??= { helpers: 0, turns: 0, read: 0, out: 0 });
    b.helpers++; b.turns += x.turns; b.read += x.read; b.out += x.out;
  }
  try {
    mkdirSync(dir, { recursive: true });
    write("usage.json", { lead: who, total, by, helpers: u });
  } catch {}
  result.usage = total;
  console.log(`RESULT ${JSON.stringify(result)}`);
  process.exit(0);
}
// A helper or Telltale that could not be reached is not this lead's fault: the run is told to stop claiming people.
const OFFLINE = /ENOTFOUND|ECONNRESET|ECONNREFUSED|ETIMEDOUT|EAI_AGAIN|fetch failed|network|socket hang up|Connection error|API Error|overloaded|rate.?limit|usage limit|HTTP 5\d\d/i;
const hold = (reason) => (result.held.push({ name: who, reason }), OFFLINE.test(reason) && (result.offline = true), finish());
const skip = (reason) => (result.skipped.push({ name: who, reason }), finish());
// Anything unexpected (Telltale unreachable mid-way, a file missing) still ends with a RESULT line and its reason,
// so the run knows what happened to this lead instead of getting nothing.
for (const ev of ["uncaughtException", "unhandledRejection"]) process.on(ev, (e) => hold(`stopped by an error: ${String(e?.message ?? e).slice(0, 300)}`));

// ---------------------------------------------------------------- the lead

const offer = rows(await telltale("list_offers", {}), "offers").find((o) => o.id === v.offer);
if (!offer) {
  console.error(`No campaign with the id ${v.offer}.`);
  process.exit(1);
}
let folderId = v.folder && UUID.test(v.folder) ? v.folder : undefined;
if (v.folder && !folderId) {
  const hits = rows(await telltale("list_folders", { offer_id: v.offer }), "folders").filter((f) => f.name === v.folder);
  if (hits.length !== 1) {
    console.error(`${hits.length} folders are named "${v.folder}": pass the folder id.`);
    process.exit(1);
  }
  folderId = hits[0].id;
}
const scope = { ...(folderId ? { folder_id: folderId } : {}), ...(v.group ? { group_id: v.group } : {}) };
const claimed = rows(await telltale("claim_leads", {
  offer_id: v.offer, ...(v.lead ? { lead_ids: [v.lead] } : { limit: 1, ...scope }), ...(v.retry ? { retry: true } : {}),
}), "leads");
const lead = claimed[0];
let checked = null; // the facts check of this run's research: verdicts by quote
if (!lead && !v.lead) {
  result.no_more_leads = true;
  finish();
}
const leadId = lead?.lead_id ?? v.lead;
dir = join(v.dir, leadId.slice(0, 8));
mkdirSync(dir, { recursive: true });

if (lead) {
  const p = lead.prospect ?? {};
  who = `${p.first_name ?? ""} ${p.last_name ?? ""}`.trim() || leadId;
  log(`${who} (${p.company_name ?? "?"}), ${lead.mode}${lead.needs_targets ? `, up to ${lead.max_targets} targets` : ""}`);
  write("claim.json", lead);
  if (lead.mode === "memo" && offer.memo_format !== "sends") hold("a reader memo is written by the conversation's /write, not by this script (the lead is researched there too)");
  if (!(p.linkedin_url || p.attributes?.linkedIn || p.attributes?.linkedin_url)) hold("no LinkedIn URL: held");
  if (!p.email) await findEmail(lead);
  await research(lead);
}
await writeLead();
finish();

// ---------------------------------------------------------------- research

async function findEmail(lead) {
  const url = lead.prospect.linkedin_url ?? lead.prospect.attributes?.linkedIn ?? lead.prospect.attributes?.linkedin_url;
  let found;
  try {
    found = await runHelper({
      label: "email lookup", dir, getleads: "email",
      system: "You look up one person's email with GetLeads and report what it returned. You never guess an address.",
      brief: `Call getleads_get_emails_from_linkedin_batch once with this LinkedIn URL and limit_per_item 3: ${url}\nReturn only this JSON, with the addresses exactly as returned (work addresses first): {"work": ["<email>"], "personal": ["<email>"], "note": "<what GetLeads answered, or why the tool could not be called>"}`,
    });
  } catch (e) {
    hold(`the GetLeads email lookup could not run (${e.message})`);
  }
  for (const email of [...(found.work ?? []), ...(found.personal ?? [])]) {
    try {
      await telltale("set_lead_email", { lead_id: lead.lead_id, email });
      lead.prospect.email = email;
      log(`email found (${(found.work ?? []).includes(email) ? "work" : "personal"})`);
      return;
    } catch (e) {
      log(`email not saved: ${e.message.slice(0, 120)}`);
    }
  }
  // /research looks on the web next; this script does not, so the lead is left as it is for a person to decide.
  hold(`no email found by GetLeads (${found.note ?? ""}): look it up by hand, or remove the lead`);
}

async function research(lead) {
  const p = lead.prospect;
  const a = p.attributes ?? {};
  const fields = rows(await telltale("list_fields", { offer_id: v.offer, ...(lead.group_id ? { group_id: lead.group_id } : {}) }), "fields");
  const base = new Set(["email", "first_name", "last_name", "company_name", "website", "linkedIn", "memo_url"]);
  const toFill = fields
    .filter((f) => f.active !== false && f.kind === "lead" && !base.has(f.key) && !a[f.source_key ?? f.key] && !p[f.source_key ?? f.key])
    .map(({ key, instruction, example }) => ({ key, instruction, example }));
  const person = {
    lead_id: lead.lead_id, name: who, title: a.current_title ?? a.job_title ?? null, company: p.company_name, website: p.website,
    city: a.contact_city ?? a.city ?? null, company_size: a.employee_count_range ?? a.company_size ?? null, icp: a.icp ?? null,
    industry: a.industry ?? null, linkedin_url_pointer_only: p.linkedin_url ?? a.linkedIn ?? null,
    known_facts: (lead.known_facts ?? []).map((f) => f.claim), fields_to_fill: toFill,
  };

  // (a) the lead's own facts
  const own = await runHelper({
    label: "researcher: lead", agent: "researcher", web: true, dir, out: join(dir, "researcher.json"), input: person,
    brief: "Research this lead (the memo's reader). Look first for a timing signal (a round, a new role, open sales roles) and at the company's own site (team, news, blog), press releases, podcasts and conference pages. Stop after 2 web searches. With nothing personal, return a `company` fact (the company's own news or what it sells, with its page and exact quote). A claim says no more than its quote: a date, title or number that is not in the quote is left out of the claim.",
    check: (d) => (Array.isArray(d.facts) ? null : "it has no `facts` list"),
  }).catch((e) => hold(`the researcher did not answer (${e.message})`));
  own.lead_id = lead.lead_id;
  if (own.attributes && Object.keys(own.attributes).length) {
    await telltale("set_lead_attributes", { lead_id: lead.lead_id, attributes: own.attributes }).catch((e) => log(`lead fields not saved: ${e.message.slice(0, 160)}`));
  }
  if (!own.facts.length) {
    const reason = own.no_detail_reason || "no fact could be quoted, not even about the company";
    await telltale("mark_no_detail", { lead_id: lead.lead_id, reason: reason.slice(0, 480) });
    skip(`no detail: ${reason}`);
  }
  log(`researcher: ${own.facts.length} facts`);

  // (b), (c) the people at their accounts
  let picker = null;
  if (lead.needs_targets) {
    const max = lead.max_targets ?? 30;
    const pick = (kept, n) => runHelper({
      label: `account-picker${n}`, agent: "account-picker", web: true, getleads: "picker", dir, timeoutMs: 40 * 60_000,
      input: {
        lead: person, campaign: offer.name, max_targets: max, getleads_budget: 300,
        written_fields: fields.filter((f) => f.kind === "written" && f.active !== false).map(({ key, instruction, needs_target }) => ({ key, instruction, needs_target })),
        ...(kept ? { already_kept: kept.map((t) => ({ name: t.name, company: t.company })), accounts_tried: [...new Set(kept.map((t) => t.company))] } : {}),
      },
      brief: max <= 1
        ? "Find the single best person for this buyer lead (max_targets 1), with the page that names them and a first fact quoted exactly."
        : `Find the targets for this buyer lead: the people at accounts this buyer's sales team would want to reach. The minimum is 29, the cap ${max}; aim for about 40 candidates. GetLeads budget: 300 records for this lead.` +
          (kept ? " This is a second pass: the people in `already_kept` are kept, so find others, at other accounts or more people at the same ones, and return only the new people (positions from 1)." : "") +
          " A claim says no more than its quote: a date, title or number that is not in the quote is left out of the claim.",
      check: (d) => (Array.isArray(d.targets) ? null : "it has no `targets` list"),
    });
    picker = await pick(null, "").catch((e) => hold(`the account-picker did not answer (${e.message})`));
    const glDown = (x) => !x.getleads?.records_bought && /getleads[^.]*(fail|unavailable|down|not found|could not|couldn't|error|404|timed? ?out|not load)/i.test(`${x.getleads?.note ?? ""} ${x.shortfall ?? ""}`);
    if (max >= 29 && picker.targets.length < 29 && !glDown(picker)) {
      log(`account-picker: ${picker.targets.length} people, under 29: asking once for more`);
      const more = await pick(picker.targets, " (more)").catch(() => null);
      if (more?.targets?.length) {
        const seen = new Set(picker.targets.map((t) => `${t.name}|${t.company}`.toLowerCase()));
        picker.targets.push(...more.targets.filter((t) => !seen.has(`${t.name}|${t.company}`.toLowerCase())));
        picker.getleads = { ...picker.getleads, records_bought: (picker.getleads?.records_bought ?? 0) + (more.getleads?.records_bought ?? 0) };
        picker.shortfall = more.shortfall ?? null;
      }
    }
    picker.targets = picker.targets.slice(0, Math.max(max, 1) + 10);
    picker.targets.forEach((t, i) => (t.position = i + 1));
    write("targets.json", picker);
    log(`account-picker: ${picker.targets.length} people, GetLeads ${picker.getleads?.records_bought ?? "?"} records`);

    // Only the people who can get a seat are researched (the picker's first max_targets, in its ranking). The extra
    // candidates it returns stand by with the picker's own fact and take the place of anyone dropped (2026-12-16: 40
    // people researched for 30 seats).
    await all(picker.targets.slice(0, max).map((t) => () => runHelper({
      label: `researcher: target ${t.position}`, agent: "researcher", web: true, dir, out: join(dir, `target-${t.position}.json`),
      input: { lead_id: `target ${t.position}`, name: t.name, title: t.title, company: t.company, company_domain: t.company_domain, naming_page: t.source_url, linkedin_url_pointer_only: t.linkedin_url, first_facts: t.facts },
      brief: "Research ONE seat target: a person at an account a buyer's team wants to reach. Find one true, sourced, quotable detail about them beyond `first_facts` (do not repeat those). At most 2 web searches, then stop; with nothing personal, return an account-news fact with `kind` `company` (page and exact quote). A claim says no more than its quote: a date, title or number that is not in the quote is left out of the claim.",
      check: (d) => (Array.isArray(d.facts) ? null : "it has no `facts` list"),
    })));
  }

  // The facts check: every claim against its own quote, before anything is saved. A claim that says more than its
  // quote is narrowed to it here, once, instead of failing a written proposal later (2026-12-15: 3 of 6 proposals were
  // lost to such claims after all their seats had been written twice).
  const list = [];
  const add = (owner, name, facts) => {
    const seen = new Set();
    for (const f of facts ?? []) {
      if (!f?.quote || !/^https?:\/\//.test(f.source_url ?? "") || seen.has(f.quote)) continue;
      seen.add(f.quote);
      list.push({ n: list.length + 1, owner, who: name, claim: f.claim, quote: f.quote, source_url: f.source_url, kind: f.kind });
    }
  };
  add("lead", `${who}, ${person.title ?? ""}, ${p.company_name}`, own.facts);
  for (const t of picker?.targets ?? []) {
    const mine = existsSync(join(dir, `target-${t.position}.json`)) ? read(`target-${t.position}.json`).facts : [];
    add(t.position, `${t.name}, ${t.title}, ${t.company}`, [...(t.facts ?? []), ...(mine ?? [])]);
  }
  const verdicts = await checkFacts(list);
  const kept = list.flatMap((f) => {
    const x = verdicts.get(f.n);
    if (!x || x.verdict === "failed") return [];
    return [{ ...f, claim: x.verdict === "narrowed" && x.claim ? x.claim : f.claim, narrowed: x.verdict === "narrowed" }];
  });
  checked = new Map(kept.map((f) => [`${f.source_url}|${f.quote}`, f.narrowed ? "claim narrowed to its quote before saving" : ""]));
  const factsOf = (owner) => kept.filter((f) => f.owner === owner).map(({ claim, quote, source_url, kind }) => ({ claim, quote, source_url, kind }));
  log(`facts check: ${list.length} facts, ${kept.filter((f) => f.narrowed).length} narrowed, ${list.length - kept.length} dropped`);
  write("facts-check.json", { facts: list.map((f) => ({ ...f, ...(verdicts.get(f.n) ?? { verdict: "failed", note: "no verdict" }) })) });

  const leadFacts = factsOf("lead");
  if (!leadFacts.length) {
    await telltale("mark_no_detail", { lead_id: lead.lead_id, reason: "no fact whose quote supports its claim" });
    skip("no detail: no fact whose quote supports its claim");
  }
  if (picker) {
    // research-save.mjs reads these files: keep what the helpers returned beside them, and hand it the checked facts.
    copyFileSync(join(dir, "researcher.json"), join(dir, "raw-researcher.json"));
    copyFileSync(join(dir, "targets.json"), join(dir, "raw-targets.json"));
    write("researcher.json", { ...own, facts: leadFacts });
    // Telltale keeps at most max_targets people: the picker's order is its ranking, so the first ones with a fact stay.
    const role = (fs) => fs.every((f) => f.kind === "role");
    const withFacts = picker.targets.map((t) => ({ ...t, facts: factsOf(t.position) })).filter((t) => t.facts.length && !role(t.facts)).slice(0, lead.max_targets ?? 30);
    write("targets.json", { ...picker, targets: withFacts });
    for (const t of picker.targets) if (existsSync(join(dir, `target-${t.position}.json`))) write(`target-${t.position}.json`, { facts: [] });
    const r = script("research-save.mjs", dir, "--lead", lead.lead_id, "--send");
    if (r.code === 3) hold("GetLeads was down for the account-picker: nothing saved, research this lead again when it works");
    if (r.code === 2 && lead.mode === "no_memo") {
      await telltale("save_facts", { lead_id: lead.lead_id, facts: leadFacts });
      log("no target found: the lead's own facts are saved");
    } else if (r.code === 2) {
      await telltale("mark_no_detail", { lead_id: lead.lead_id, reason: "no target with a true detail" });
      skip("no detail: no target with a true detail");
    } else if (r.code !== 0) hold(`the research could not be saved (${r.text.slice(-300)})`);
  } else {
    await saveFacts(lead.lead_id, leadFacts);
  }
}

async function saveFacts(lead_id, facts) {
  try {
    await telltale("save_facts", { lead_id, facts });
  } catch (e) {
    // "fact 2 has no quote": drop the facts it names and save the rest once.
    const bad = new Set([...e.message.matchAll(/fact (\d+)/g)].map((m) => Number(m[1]) - 1));
    const rest = facts.filter((_, i) => !bad.has(i));
    if (!bad.size || !rest.length) hold(`the facts could not be saved (${e.message.slice(0, 200)})`);
    await telltale("save_facts", { lead_id, facts: rest }).catch((e2) => hold(`the facts could not be saved (${e2.message.slice(0, 200)})`));
  }
}

/** list: [{ n, who, claim, quote, source_url }] → Map n → { verdict, claim, note } */
async function checkFacts(list) {
  const out = new Map();
  const batches = [];
  for (let i = 0; i < list.length; i += 30) batches.push(list.slice(i, i + 30));
  const done = await all(batches.map((b, i) => () => runHelper({
    label: `fact-checker: facts ${i + 1}`, agent: "fact-checker", dir,
    input: { check: "facts", facts: b.map(({ n, who, claim, quote, source_url }) => ({ n, who, claim, quote, source_url })) },
    brief: "check: facts. Judge each claim against its own quote, as your instructions say for a facts check, and return one entry per fact.",
    check: (d) => (Array.isArray(d.facts) ? null : "it has no `facts` list"),
  })));
  for (const d of done) for (const f of d.facts ?? []) out.set(f.n, f);
  if (done.some((d) => d.error)) log(`facts check: ${done.filter((d) => d.error).length} batch(es) gave no answer; their facts are left out`);
  return out;
}

// ---------------------------------------------------------------- writing

async function writeLead() {
  const groupId = lead?.group_id ?? v.group;
  const unwritten = rows(await telltale("list_unwritten", { offer_id: v.offer, limit: 25, ...(groupId ? { group_id: groupId } : folderId ? { folder_id: folderId } : {}) }), "leads");
  const item = unwritten.find((x) => x.lead_id === leadId);
  if (!item) hold(lead ? "researched and saved, but not among the 25 unwritten leads Telltale lists: write it by name later" : "this lead is not researched-and-unwritten (new leads are claimed; a memo that exists is revised with /revise)");
  if (!who) who = `${item.prospect?.first_name ?? ""} ${item.prospect?.last_name ?? ""}`.trim() || leadId;
  const mode = item.group?.mode ?? "memo";
  if (mode === "memo" && item.format !== "sends") hold("a reader memo is written by the conversation's /write, not by this script");

  // The copy of every campaign attached to the lead's group, with its slots.
  const copies = [];
  for (const t of (item.templates ?? []).filter((t) => (t.channel ?? "instantly") === "instantly" && t.campaign_id)) {
    const copy = await telltale("get_email_template", { group_id: item.group.id, campaign_id: t.campaign_id });
    write(`template-${String(t.campaign_id).slice(0, 8)}.json`, copy);
    copies.push(copy);
    if (copy.problems?.length) log(`the copy of ${t.campaign_name ?? t.campaign_id} has problems (pushing to it is blocked until fixed): ${JSON.stringify(copy.problems).slice(0, 200)}`);
  }
  if (!copies.length && !(item.templates ?? []).length) hold("its group has no email copy yet: bring in the copy of the campaign this group will go to first");
  write("unwritten.json", item);

  // Verdicts for every saved fact. Facts this run just checked keep that verdict; facts saved earlier are checked
  // now, as saved (a claim that overstates its quote cannot be narrowed any more: it is left out of the writing).
  const facts = [...(item.facts ?? []).filter((f) => !f.target_id).map((f) => ({ f, who: `${who}, ${item.prospect?.company_name ?? ""}` })),
    ...(item.targets ?? []).flatMap((t) => (t.facts ?? []).map((f) => ({ f, who: `${t.name}, ${t.title}, ${t.company}` })))];
  const verdicts = [];
  const bad = new Set();
  const todo = [];
  for (const x of facts) {
    const note = checked?.get(`${x.f.source_url}|${x.f.quote}`);
    if (note !== undefined) verdicts.push({ fact_id: x.f.id, verdict: "verified", note });
    else todo.push(x);
  }
  if (todo.length) {
    const got = await checkFacts(todo.map((x, i) => ({ n: i + 1, who: x.who, claim: x.f.claim, quote: x.f.quote, source_url: x.f.source_url })));
    todo.forEach((x, i) => {
      const r = got.get(i + 1);
      if (r?.verdict === "verified") verdicts.push({ fact_id: x.f.id, verdict: "verified", note: "" });
      else bad.add(x.f.id);
    });
    log(`facts check of saved facts: ${todo.length} checked, ${bad.size} left out (the claim says more than its quote)`);
  }
  const usable = {
    ...item,
    facts: (item.facts ?? []).filter((f) => !f.target_id && !bad.has(f.id)),
    targets: (item.targets ?? []).map((t) => ({ ...t, facts: (t.facts ?? []).filter((f) => !bad.has(f.id)) })).filter((t) => t.facts.length),
  };
  if (!usable.facts.length) hold("none of the lead's saved facts has a quote that supports its claim: research it again");
  if (bad.size) write("unwritten.json", usable); // the scripts below build every later input from this file
  write("check-facts.json", { verdicts });

  if (mode === "no_memo") return writeLines(usable, copies, verdicts);
  if (!usable.targets.length) hold("no target has a fact whose quote supports it: research it again");
  return writeProposal(usable, copies);
}

async function writeProposal(item, copies) {
  const targets = item.targets.map(({ lead_id: _l, linkedin_url, ...t }) => ({ ...t, has_linkedin_url: !!linkedin_url }));
  const planInput = slim({
    format: "sends", mode: "plan", today, offer_id: v.offer, campaign: { ...item.campaign, copies },
    prospect: item.prospect, facts: item.facts, fields: item.fields, targets,
  });
  const wantSeats = (d) => (!d.sends?.seats?.length ? "it has no `sends.seats`" : null);
  const plan = await runHelper({
    label: "memo-writer: plan", agent: "memo-writer", dir, out: join(dir, "plan.json"), timeoutMs: 30 * 60_000,
    notes: [R.memoVoice, R.voice, R.parts, R.seat, R.campaign, R.lessons, R.craft], input: planInput,
    brief: `Mode: plan. Format: sends. Today: ${today}. Write the proposal plan for this one lead: the buyer's parts in full, and a seat plan for every one of the ${targets.length} targets (target_id, wave, hook, map_label, object, one_ask, card_to, cited_fact_ids), plus \`dropped\`. The proposal aims for 20 to 30 seats, so plan a seat for every target: a person with nothing personal keeps their seat on their account's news and their confirmed role (a \`company\` fact), with an object built on that news. Drop a target only when none of its facts can carry a seat at all (its only fact is about family, health or money, or says nothing), and say why. Every fact given was checked against its quote: a claim already says only what its quote says, so add nothing to it. The campaign's copy and its slots are in \`campaign.copies\`, its booking link in \`campaign.booking_url\`.`,
    check: wantSeats,
  }).catch((e) => hold(`researched and saved, but the plan was not written (${e.message})`));
  log(`plan: ${plan.sends.seats.length} seats, ${plan.sends.waves?.length ?? "?"} waves, dropped ${plan.dropped?.length ?? 0}`);

  // Objects, then seats, each group in its own helper.
  script("proposal-inputs.mjs", dir, "objects", "--today", today);
  await all(readdirSync(dir).filter((f) => /^objects-in-\d+-\d+\.json$/.test(f)).map((f) => async () => {
    const d = await runHelper({
      label: `object-sourcer: ${f.slice(11, -5)}`, agent: "object-sourcer", web: true, dir, notes: [R.campaign], input: read(f),
      brief: `Source the objects of these proposal seats (a \`sends\` memo, offer ${v.offer}), each within the proposal budget, in the order given. Return {"objects": [...]} with each seat's number.`,
      check: (x) => (Array.isArray(x) || Array.isArray(x.objects) ? null : "it has no `objects` list"),
    });
    const given = read(f);
    // proposal-inputs.mjs matches a sourced object to its seat by target_id.
    write(f.replace("objects-in-", "objects-"), (Array.isArray(d) ? d : d.objects).map((o, i) => ({ ...o, target_id: (given.find((g) => g.seat === o.seat) ?? given[i])?.target_id })));
  }));
  script("proposal-inputs.mjs", dir, "seats", "--today", today);
  const seatNotes = [R.campaign, R.voice, R.seat, R.lessons, R.craft];
  const seatFiles = readdirSync(dir).filter((f) => /^seats-in-\d+-\d+\.json$/.test(f));
  const wrote = await all(seatFiles.map((f) => () => runHelper({
    label: `seat-writer: ${f.slice(9, -5)}`, agent: "seat-writer", dir, out: join(dir, f.replace("seats-in-", "seats-")), notes: seatNotes, input: slim(read(f)),
    brief: "Expand these seats from their locked plans, as your instructions say. Every fact given was checked against its quote: a claim already says only what its quote says, so add nothing to it (no date, title, number or reason the claim does not give).",
    check: (d) => (Array.isArray(d.seats) ? null : "it has no `seats` list"),
  })));
  if (wrote.every((w) => w.error)) hold(`researched and saved, but no seat was written (${wrote[0].error})`);
  script("proposal-assemble.mjs", dir);

  // The check: the frame and each group of seats. The facts already have their verdicts (check-facts.json).
  const checkNotes = [R.campaign, R.voice, R.parts, R.seat];
  const runChecks = async (files, tag) => {
    const got = await all(files.map((f) => async () => {
      const d = await runHelper({
        label: `fact-checker: ${f.slice(9, -5)}${tag}`, agent: "fact-checker", dir, notes: checkNotes, input: slim(read(f)),
        brief: `check: ${read(f).check}. Every fact in this input already has its verdict (its claim was checked against its quote and says only what the quote says): return "verdicts": [] and use the facts to judge every sentence. Give every problem its \`fix\`, as your instructions say.`,
        check: (x) => (Array.isArray(x.unsupported) ? null : "it has no `unsupported` list"),
      });
      const name = f.replace("check-in-", `check-${tag ? "r2-" : ""}`);
      write(name, { ...d, verdicts: [] });
      return name;
    }));
    const failed = got.filter((g) => g.error);
    if (failed.length) hold(`researched and saved, but ${failed.length} check(s) did not answer, so the proposal was not saved (${failed[0].error})`);
    return got;
  };
  script("proposal-inputs.mjs", dir, "checks", "--today", today);
  await runChecks(readdirSync(dir).filter((f) => /^check-in-.*\.json$/.test(f)), "");
  script("proposal-assemble.mjs", dir, "--fix");

  // What no fix covered goes back to a writer once, at high effort: that seat alone, or the frame.
  let left = existsSync(join(dir, "fix-left.json")) ? read("fix-left.json") : [];
  const dropped = [...(plan.dropped ?? []), ...wrote.flatMap((w) => w.dropped ?? [])];
  if (left.length) {
    let draft = read("draft.json");
    const seatIds = [...new Set(left.map((l) => l.target_id).filter(Boolean))].filter((id) => draft.sends.seats.some((s) => s.target_id === id));
    const frameLeft = left.filter((l) => !l.target_id || !seatIds.includes(l.target_id));
    log(`redo: ${seatIds.length} seat(s)${frameLeft.length ? " and the frame" : ""} go back to a writer`);
    const sheets = seatFiles.map((f) => read(f));
    const redone = await all(seatIds.map((id) => () => {
      const sheet = sheets.find((s) => s.seats.some((x) => x.plan.target_id === id));
      return runHelper({
        label: `seat-writer: redo ${id.slice(0, 8)}`, agent: "seat-writer", effort: "high", dir, notes: seatNotes,
        input: slim({ ...sheet, seats: sheet.seats.filter((x) => x.plan.target_id === id), your_first_version: draft.sends.seats.find((s) => s.target_id === id), what_failed: left.filter((l) => l.target_id === id).map(({ where, text, problem }) => ({ where, text, problem })) }),
        brief: "A fix: the fact-checker rejected lines of this one seat that no rewording of a single line could repair. Write the seat again from its locked plan and facts, repairing what `what_failed` names and keeping every other line of `your_first_version` word for word. Say only what the seat's facts support.",
        check: (d) => (Array.isArray(d.seats) ? null : "it has no `seats` list"),
      });
    }));
    const newSeats = redone.flatMap((r) => r.seats ?? []);
    for (const s of newSeats) {
      const { hook: _h, ...seat } = s;
      draft.sends.seats = draft.sends.seats.map((old) => (old.target_id === seat.target_id ? seat : old));
    }
    draft.sends.checks = [...(draft.sends.checks ?? []), ...redone.flatMap((r) => r.checks ?? [])];
    let frameRedone = false;
    if (frameLeft.length) {
      const { seats, ...frameSends } = draft.sends;
      const { sends: _s, ...frame } = draft;
      const fixed = await runHelper({
        label: "memo-writer: redo frame", agent: "memo-writer", effort: "high", dir, timeoutMs: 30 * 60_000,
        notes: [R.memoVoice, R.voice, R.parts, R.campaign, R.lessons, R.craft],
        input: slim({ format: "sends", mode: "plan", today, campaign: { ...item.campaign, copies }, prospect: item.prospect, facts: item.facts, fields: item.fields,
          targets,
          your_frame: { ...frame, sends: frameSends }, what_failed: frameLeft.map(({ where, text, problem }) => ({ where, text, problem })) }),
        brief: "A fix in plan mode, the frame only: the fact-checker rejected the lines in `what_failed`. Change only those, keeping every other line of `your_frame` word for word. The seats are locked and not shown (`targets` holds their people and facts, for a line that names one of them): return the same JSON as `your_frame` (the buyer's parts and `sends` without `seats`).",
        check: (d) => (d.sends ? null : "it has no `sends`"),
      }).catch((e) => ({ error: e.message }));
      if (!fixed.error) {
        const { sends: fs2, dropped: _d, ...rest } = fixed;
        const { seats: _x, ...restSends } = fs2;
        draft = { ...draft, ...rest, sends: { ...draft.sends, ...restSends } };
        frameRedone = true;
      }
    }
    write("draft.json", draft);
    // Check again only what changed.
    const again = [];
    if (newSeats.length) {
      const base = read(readdirSync(dir).find((f) => /^check-in-seats-/.test(f)));
      const ids = new Set(newSeats.map((s) => s.target_id));
      write("check-in-redo-seats.json", { ...base, check: "seats (rewritten)", seats: draft.sends.seats.filter((s) => ids.has(s.target_id)), targets: item.targets.filter((t) => ids.has(t.id)) });
      again.push("check-in-redo-seats.json");
    }
    if (frameRedone) {
      script("proposal-inputs.mjs", dir, "checks", "--today", today);
      again.push("check-in-frame.json");
    }
    const second = again.length ? await runChecks(again, " (2)") : [];
    if (second.length) script("proposal-assemble.mjs", dir, "--fix", "--checks", second.join(","));
    const still = second.length && existsSync(join(dir, "fix-left.json")) ? read("fix-left.json") : [];
    const failedSeats = new Set([...seatIds.filter((id) => !newSeats.some((s) => s.target_id === id)), ...still.map((l) => l.target_id).filter(Boolean)]);
    const frameStill = [...still.filter((l) => !l.target_id), ...(frameLeft.length && !frameRedone ? frameLeft : [])];
    if (frameStill.length) hold(`researched and saved, but the proposal's frame still failed the check after one redo: ${frameStill.map((l) => `${l.where}: ${l.problem}`).join("; ").slice(0, 400)}. Not saved; it needs a person's review.`);
    if (failedSeats.size) {
      // A seat that still fails is left out, as a seat that cannot be written is; the rest of the proposal is saved.
      draft = read("draft.json");
      const frameText = JSON.stringify({ ...draft, sends: { ...draft.sends, seats: undefined } });
      for (const id of failedSeats) {
        const seat = draft.sends.seats.find((s) => s.target_id === id);
        const t = item.targets.find((x) => x.id === id);
        const others = draft.sends.seats.filter((s) => s.target_id !== id);
        const named = t && t.name.split(/\s+/).filter((w) => w.length > 3).some((w) => frameText.includes(w));
        if (!seat) continue;
        if (!others.some((s) => s.wave === seat.wave) || named) hold(`researched and saved, but the seat for ${t?.name ?? id} still failed the check after one redo and the proposal cannot stand without it. Not saved; it needs a person's review.`);
        draft.sends.seats = others;
        dropped.push({ target_id: id, why: `${t?.name ?? id}: left out, the seat still failed the fact check after one redo` });
      }
      write("draft.json", draft);
      log(`left out ${failedSeats.size} seat(s) that still failed the check`);
    }
  }

  // Save. Telltale's own refusal (a line over its length, a slot it breaks) is fixed once by the writer, then held.
  let saved = script("proposal-assemble.mjs", dir, "--send");
  // A refusal that names one value by its path ("sends.seats.18.map_label: Too big: … <=50 characters") is repaired
  // there and nowhere else: the writer rewrites that one value to fit, up to 4 values.
  for (let i = 0; i < 4 && saved.code !== 0; i++) {
    const m = saved.text.match(/"message":"((?:sends|variables|headline|body|true_detail|cta)[\w.]*): ([^"]+)"/);
    if (!m) break;
    const draft = read("draft.json");
    const keys = m[1].split(".");
    const parent = keys.slice(0, -1).reduce((o, k) => o?.[k], draft);
    const value = parent?.[keys.at(-1)];
    if (typeof value !== "string") break;
    const seat = keys[1] === "seats" ? draft.sends.seats[Number(keys[2])] : null;
    const fixed = await runHelper({
      label: `memo-writer: fit ${m[1]}`, agent: "memo-writer", effort: "medium", dir, notes: [R.voice],
      input: { path: m[1], value, telltale_refused_it_with: m[2], ...(seat ? { the_seat_it_belongs_to: { map_label: seat.map_label, object: seat.object?.name, why: seat.why } } : {}) },
      brief: 'A fix of one value: Telltale refused to save the proposal because the value at `path` breaks the limit in `telltale_refused_it_with`. Rewrite only that value so it fits, saying the same thing in the same voice with nothing new added. Return only {"value": "<the new value>"}.',
      check: (d) => (typeof d.value === "string" && d.value ? null : "it has no `value`"),
    }).catch(() => null);
    if (!fixed) break;
    parent[keys.at(-1)] = fixed.value;
    write("draft.json", draft);
    log(`fitted ${m[1]}`);
    saved = script("proposal-assemble.mjs", dir, "--send");
  }
  if (saved.code !== 0 && /invalid_input|max_length|slot|too long|must/i.test(saved.text) && !/FAILED facts|no verdict/.test(saved.text)) {
    const draft = read("draft.json");
    const { seats, ...frameSends } = draft.sends;
    const { sends: _s, ...frame } = draft;
    const fixed = await runHelper({
      label: "memo-writer: fix refused save", agent: "memo-writer", effort: "high", dir, notes: [R.memoVoice, R.voice, R.parts, R.campaign],
      input: slim({ format: "sends", mode: "plan", campaign: { ...item.campaign, copies }, prospect: item.prospect, facts: item.facts, fields: item.fields, your_frame: { ...frame, sends: frameSends }, telltale_refused_the_save_with: saved.text.slice(-1200) }),
      brief: "A fix in plan mode, the frame only: Telltale refused to save the proposal, with the message in `telltale_refused_the_save_with`. If it names a line of `your_frame` (a written field, a wave, a calendar week), fix only that and keep every other line word for word; return the same JSON as `your_frame`. If it names something in a seat, return `your_frame` unchanged.",
      check: (d) => (d.sends ? null : "it has no `sends`"),
    }).catch(() => null);
    if (fixed) {
      const { sends: fs2, dropped: _d, ...rest } = fixed;
      const { seats: _x, ...restSends } = fs2;
      write("draft.json", { ...draft, ...rest, sends: { ...draft.sends, ...restSends } });
      saved = script("proposal-assemble.mjs", dir, "--send");
    }
  }
  if (saved.code !== 0) hold(`researched and saved, but Telltale did not accept the proposal: ${saved.text.slice(-400)}`);
  const out = existsSync(join(dir, "save-out.json")) ? read("save-out.json") : {};
  const final = read("draft.json");
  result.done.push({
    name: who, company: item.prospect?.company_name ?? "", mode: "memo", seats: final.sends.seats.length, waves: final.sends.waves?.length ?? 0,
    page_url: out.page_url ?? "", doc_url: out.doc_url ?? "", lines: {}, dropped: dropped.map((d) => d.why ?? d.target_id),
  });
}

async function writeLines(item, copies, verdicts) {
  const target = item.targets?.[0];
  const one = slim({ lead_id: item.lead_id, prospect: item.prospect, facts: item.facts, ...(target ? { target } : {}), fields: item.fields });
  const campaign = { ...item.campaign, copies: copies.length ? copies : item.templates };
  const notes = [R.memoVoice, R.lines, ...(offer.memo_format === "sends" ? [R.lessons] : [])];
  const draftOf = (d) => (d.leads ?? []).find((l) => l.lead_id === item.lead_id) ?? (d.leads ?? [])[0];
  const writer = (extra, brief, effort) => runHelper({
    label: `memo-writer: lines${effort ? " (redo)" : ""}`, agent: "memo-writer", effort, dir, notes, input: slim({ mode: "lines", offer_id: v.offer, campaign, leads: [{ ...one, ...extra }] }),
    brief, check: (d) => (Array.isArray(d.leads) ? null : "it has no `leads` list"),
  });
  const checker = (draft, tag) => runHelper({
    label: `fact-checker: lines${tag}`, agent: "fact-checker", dir, notes: [R.campaign],
    input: slim({ check: "lines", offer_id: v.offer, campaign, leads: [{ ...one, draft }] }),
    brief: 'check: lines. A no-memo lead: check its `draft` (the `true_detail` and every line in `variables`) against its facts, its fields and the campaign\'s copy and slots. Every fact already has its verdict (its claim says only what its quote says): return "verdicts": [] for the lead. Give every problem its `fix`.',
    check: (d) => (Array.isArray(d.leads) ? null : "it has no `leads` list"),
  });
  const problems = (c) => {
    const l = (c.leads ?? [])[0] ?? {};
    return [...(l.unsupported ?? []), ...(l.fields ?? [])];
  };
  // A problem whose fix is a whole line's value is applied here; anything else goes back to the writer once.
  const applyFixes = (draft, probs) => {
    const leftOver = [];
    for (const pr of probs) {
      const key = pr.key ?? Object.keys(draft.variables ?? {}).find((k) => draft.variables[k] === pr.text || draft.variables[k]?.includes(pr.text ?? "\u0000"));
      if (typeof pr.fix === "string" && pr.fix && pr.key && key) draft.variables[key] = pr.fix;
      else if (typeof pr.fix === "string" && pr.fix && key && pr.text) draft.variables[key] = draft.variables[key].split(pr.text).join(pr.fix);
      else if (typeof pr.fix === "string" && pr.fix && pr.text && draft.true_detail?.includes(pr.text)) draft.true_detail = draft.true_detail.split(pr.text).join(pr.fix);
      else leftOver.push(pr);
    }
    return leftOver;
  };

  let d = await writer({}, "Mode: lines. Write this no-memo lead's `true_detail` and every written field, each reading right in every slot of the campaign's copy. Every fact given was checked against its quote: add nothing to a claim.").catch((e) => hold(`researched and saved, but the lines were not written (${e.message})`));
  let draft = draftOf(d);
  if (!draft) hold(`researched and saved, but its facts cannot carry the lines (${(d.dropped ?? [])[0]?.why ?? "the writer left it out"})`);
  let left = applyFixes(draft, problems(await checker(draft, "").catch((e) => hold(`researched and saved, but the lines check did not answer (${e.message})`))));
  if (left.length) {
    d = await writer({ your_first_version: draft, what_failed: left }, "Mode: lines, a fix: the fact-checker rejected the lines in `what_failed` of `your_first_version`. Write only those again from the facts, keeping every other line word for word, and return the lead's complete lines.", "high").catch(() => null);
    draft = d ? draftOf(d) : null;
    if (!draft) hold("researched and saved, but the lines still failed the check after one redo: it needs a person's review");
    left = applyFixes(draft, problems(await checker(draft, " (2)").catch(() => ({ leads: [{ unsupported: [{ problem: "the second check did not answer" }] }] }))));
    if (left.length) hold(`researched and saved, but the lines still failed the check after one redo: ${left.map((l) => l.problem).join("; ").slice(0, 300)}`);
  }
  write("lines.json", draft);
  const cited = (draft.cited_fact_ids ?? []).filter((id) => verdicts.some((x) => x.fact_id === id));
  if (!cited.length) hold("researched and saved, but the lines cite no saved fact: it needs a person's review");
  const payload = { lead_id: item.lead_id, true_detail: draft.true_detail, variables: draft.variables, cited_fact_ids: cited, checker_report: { verdicts: verdicts.filter((x) => cited.includes(x.fact_id)) } };
  await telltale("save_lines", payload).catch((e) => hold(`researched and saved, but Telltale did not accept the lines: ${e.message.slice(0, 400)}`));
  result.done.push({ name: who, company: item.prospect?.company_name ?? "", mode: "no_memo", seats: 0, page_url: "", doc_url: "", lines: draft.variables });
}
