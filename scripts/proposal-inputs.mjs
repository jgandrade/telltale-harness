#!/usr/bin/env node
/**
 * Writes the input files for a proposal's helpers from the lead's run folder, without an AI, so the orchestrator
 * never builds or reads them by hand (/write, "Offers whose memo is a proposal"). Needs unwritten.json (the lead's
 * list_unwritten item) and:
 *   objects  plan.json            → objects-in-<a>-<b>.json, 5 seats each, for object-sourcer (outputs objects-<a>-<b>.json)
 *   seats    plan.json, objects-* → seats-in-<a>-<b>.json, 4 to 6 seats each, for seat-writer (outputs seats-<a>-<b>.json)
 *   checks   draft.json           → check-in-frame.json and check-in-seats-<a>-<b>.json, 5 seats each, for fact-checker
 *                                   (outputs check-frame.json, check-seats-<a>-<b>.json)
 * The seats and checks inputs carry `campaign`: the full email copy of every campaign attached to the lead's group
 * (template-<campaign>.json from get_email_template, else the `templates` of the list_unwritten item) and the campaign's
 * booking_url and cta (offer.json: the list_offers reply, or the campaign's own row). It is the only source for what a
 * memo says about us, its ask and its cta.
 * Prints one line: the files written. Give each helper its input file and its output file, nothing else.
 *
 *   node scripts/proposal-inputs.mjs <lead folder> objects|seats|checks [--today 2026-12-15]
 */
import { readFileSync, writeFileSync, readdirSync, existsSync } from "node:fs";
import { join } from "node:path";
import { parseArgs } from "node:util";

const { values, positionals } = parseArgs({ allowPositionals: true, options: { today: { type: "string" } } });
const [dir, what] = positionals;
if (!dir || !["objects", "seats", "checks"].includes(what)) {
  console.error("Usage: node scripts/proposal-inputs.mjs <lead folder> objects|seats|checks [--today YYYY-MM-DD]");
  process.exit(1);
}
const read = (f) => JSON.parse(readFileSync(join(dir, f), "utf8"));
const write = (f, v) => (writeFileSync(join(dir, f), JSON.stringify(v, null, 1)), f);
const lead = read("unwritten.json");
const offerId = lead.fields?.[0]?.offer_id ?? lead.offer_id;
const today = values.today ?? new Date().toISOString().slice(0, 10);
const targetById = new Map((lead.targets ?? []).map((t) => [t.id, t]));
// Groups of at most `max`, as even as possible (13 seats in 5s → 5, 4, 4).
const groups = (n, max) => {
  const k = Math.ceil(n / max) || 1;
  const out = [];
  for (let i = 0, a = 0; i < k; i++) {
    const size = Math.floor(n / k) + (i < n % k ? 1 : 0);
    out.push([a, a + size]);
    a += size;
  }
  return out.filter(([a, b]) => b > a);
};
const files = [];
const notes = [];
const campaignCopy = () => {
  const saved = readdirSync(dir).filter((f) => /^template-.+\.json$/.test(f)).sort();
  const copies = saved.length ? saved.map((f) => ({ file: f, copy: read(f) })) : (lead.templates ?? []);
  let offer = {};
  if (existsSync(join(dir, "offer.json"))) {
    const o = read("offer.json");
    const list = Array.isArray(o) ? o : Array.isArray(o?.offers) ? o.offers : [o];
    offer = list.find((x) => x && x.id === offerId) ?? (list.length === 1 ? list[0] : null) ?? {};
  } else notes.push("(no offer.json: the booking link was not passed)");
  if (!copies.length) notes.push("(no campaign copy: no template-<campaign>.json and no templates in unwritten.json)");
  return { name: offer.name ?? null, booking_url: offer.booking_url || null, cta: offer.cta || null, copies };
};

if (what === "objects") {
  const seats = read("plan.json").sends.seats;
  for (const [a, b] of groups(seats.length, 5)) {
    const items = seats.slice(a, b).map((p, i) => {
      const t = targetById.get(p.target_id) ?? {};
      return { seat: a + i + 1, target_id: p.target_id, hook: p.hook, company: t.company, object: p.object };
    });
    files.push(write(`objects-in-${a + 1}-${b}.json`, items));
  }
}

if (what === "seats") {
  const plan = read("plan.json").sends;
  const sourced = new Map();
  for (const f of readdirSync(dir).filter((x) => /^objects-\d+-\d+\.json$/.test(x))) {
    for (const o of read(f)) sourced.set(o.target_id ?? `seat-${o.seat}`, o);
  }
  const p = lead.prospect ?? {};
  const sheet = {
    offer_id: offerId, today, campaign: campaignCopy(),
    buyer: { name: `${p.first_name ?? ""} ${p.last_name ?? ""}`.trim(), title: p.attributes?.current_title ?? "", company: p.company_name },
    market: plan.market, waves: plan.waves, calendar: plan.calendar,
  };
  let unsourced = 0;
  // 4 to 6 seats per seat-writer: as many groups as about 5 each gives, never more than 6 in one.
  const n = plan.seats.length;
  const k = Math.max(Math.ceil(n / 6), Math.round(n / 5), 1);
  for (const [a, b] of groups(n, Math.ceil(n / k))) {
    const seats = plan.seats.slice(a, b).map((s, i) => {
      const o = sourced.get(s.target_id) ?? sourced.get(`seat-${a + i + 1}`);
      if (!o) unsourced++;
      const { seat: _s, target_id: _t, changed: _c, ...found } = o ?? {};
      return { seat: a + i + 1, plan: { ...s, object: { ...s.object, ...found, plate: s.object?.plate } }, target: targetById.get(s.target_id) };
    });
    files.push(write(`seats-in-${a + 1}-${b}.json`, { ...sheet, seats }));
  }
  if (unsourced) files.push(`(${unsourced} seats have no sourced object yet)`);
}

if (what === "checks") {
  const draft = read("draft.json");
  const { seats, ...frameSends } = draft.sends;
  const { sends: _s, ...frame } = draft;
  const campaign = campaignCopy();
  files.push(write("check-in-frame.json", {
    check: "frame", offer_id: offerId, campaign, prospect: lead.prospect, fields: lead.fields,
    facts: (lead.facts ?? []).filter((f) => !f.target_id),
    memo: { ...frame, sends: frameSends },
    seat_targets: (lead.targets ?? []).map(({ id, position, name, title, company }) => ({ id, position, name, title, company })),
  }));
  for (const [a, b] of groups(seats.length, 5)) {
    const part = seats.slice(a, b);
    files.push(write(`check-in-seats-${a + 1}-${b}.json`, {
      check: `seats ${a + 1}-${b}`, offer_id: offerId, campaign, seats: part,
      targets: part.map((s) => targetById.get(s.target_id)).filter(Boolean),
    }));
  }
}

console.log(`${what}: ${[...files, ...notes].join(", ")}`);
