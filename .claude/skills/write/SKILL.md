---
name: write
description: Write fact-checked memos (or, for no-memo leads, only their email lines) for researched Telltale leads with memo-writer, seat-writer and fact-checker agents, and fill a line added later. Use when the user types /write.
argument-hint: "[how many, default 10, max 25] [folder name] [group: memo or no memo] [offer id]"
disable-model-invocation: true
---

Arguments: `$ARGUMENTS` (count, default 10, max 25; optional folder name; optional group; optional offer id).

Offer: use the offer id from the arguments if one was given. Otherwise call Telltale `list_offers`; if it
returns one offer, use its id, and if it returns several, show them and ask which one. Reach Telltale's data only
through the Telltale tools (and `scripts/lead-file.mjs` to read lead files). Never query a database
or look for ids anywhere else. If a tool is missing or fails, stop and report it.

0. There is no per-campaign brief: the campaign's setup in Telltale is the source. From `list_offers`, note an empty
   `booking_url` (the page's booking button goes nowhere) or empty `logo_row` and `social_proof` (no proof block on
   the page); say so at the start and in the report. Keep the campaign's row (`booking_url`, and its `cta` when it
   has one): with the email copy of step 2 it is **the campaign's copy**, the only source for what a memo says about
   us, its ask and its `cta`.
Folder (optional): if the arguments name a folder, call Telltale `list_folders` with the offer and match it by
name. Names need not be unique: if several match, show them (kind, filter or file, date made) and ask which one.
Pass its id as `folder_id` to every tool below that takes one, so only that folder's leads are used.
Group (optional): if the arguments or the operator name one ("the no-memo ones"), call Telltale `list_groups` with
the folder and pass the group's id as `group_id` to `list_unwritten`.

1. Call Telltale `list_unwritten` with `{ "offer_id", "limit": <count> }` (and `folder_id`, `group_id`). Each item has
   `lead_id`, `folder_id`, `group` (`id`, `name`, `mode`), `prospect`, `facts` (each with `id`, `claim`, `source_url`,
   `quote`), `targets`, `fields` (its group's written fields: key, instruction, example, max_length, required; they go
   in `variables`; never write `memo_url`, the app fills it) and `templates` (the copy of every campaign attached to
   its group). If it returns none, say so and stop.
   **Split by mode.** After step 2 (every lead needs its slots), items whose `group.mode` is `no_memo` follow
   "No-memo leads: only the lines" below; the rest follow steps 3 to 9.
2. **Slots.** Each campaign a group pushes to keeps its own copy, attached to the group. For each group among the
   items, call Telltale `get_email_template` with `group_id` and each attached Instantly campaign's `campaign_id`
   (from `templates`). Keep every copy's `slots`: for each written field, every enabled place it sits in that copy
   with the text `before` and `after` it. A lead's lines must read right in the slots of every copy of its group; a
   field with no slots in any copy is not sent (write it anyway). Keep each copy's full text too (every step and
   variant, subject and body, as `get_email_template` returns it; the `templates` of step 1 when that is all there
   is): steps 3 and 5 pass it on. If a copy's `problems` is not empty, say so at the
   start and in the report (pushing the group to that campaign is blocked until it is fixed). A group with no copy
   at all: skip its leads and say "bring in the email copy of the campaign this group will go to first" (its lines
   could not be checked against any copy).
3. For up to 5 leads at a time, in parallel, start a `memo-writer` agent. Give it the offer id, the prospect (with its
   attributes: city, title, icp), the facts with their ids, the lead's `fields`, the slots of its group's copies and
   **the campaign's copy**: the full email copy of every campaign attached to the lead's group (step 2) and the
   campaign's `booking_url` and `cta` from `list_offers` (step 0). Tell it to read
   [rules/memo-voice.md](../../../rules/memo-voice.md), [rules/reader-memo.md](../../../rules/reader-memo.md), [rules/seat.md](../../../rules/seat.md). It returns JSON with `headline`, `true_detail`, `body`,
   `gift_ideas`, `cta`, `variables`, `cited_fact_ids`, `seat` (with an object idea: `name`, `plate`, `why`).
4. For each draft, start an `object-sourcer` agent with the offer id, the seat's object idea, the `true_detail` and
   the prospect (name, company, city). It returns `name`, `availability`, `availability_note`, `where`,
   `where_url`, `fallback`, `fallback_cost`, `cost` and `changed`. Put them in `seat.object` (keep the writer's
   `plate`; drop `why` and `changed`). If `changed` is not empty, tell the writer in step 6 only if the plate or note
   no longer fits the new object.
5. For each draft, start a `fact-checker` agent with the draft, the cited facts (id, claim, source_url, quote), the
   prospect (name, company, city, title, icp), the written fields from step 1, the offer id and the campaign's copy
   exactly as the writer got it (the full email copy of every campaign attached to the group, `booking_url`, `cta`):
   it checks what the draft says about us, the ask and the `cta` against it.
   It returns `{ "verdicts": [{ "fact_id", "verdict", "note" }], "unsupported": [...], "fields": [...] }`.
6. If any verdict is `failed`, or `unsupported` or `fields` is not empty, send the draft back to `memo-writer` once
   (it runs at high effort), listing the failed facts (remove them from the facts it may use), the unsupported
   sentences and the field problems. Check the new draft again, telling the fact-checker which facts are already
   verified (it fetches only new ones); merge the first check's verdicts with the new ones for `save_memo`. If it still fails, do not retry: skip the lead and
   report it for human review, with what failed. Redo only the step that failed; never rerun research or the whole
   run to fix one memo.
7. Call Telltale `save_memo` with `lead_id`, the draft fields with the full `seat` and
   `"checker_report": { "verdicts": <the verdicts> }`. If it answers with `invalid_input` (for example a written
   field over max_length or missing, or a seat problem), fix only what it names and save once more.
8. **Images, always, without asking.** Follow `.claude/skills/images/SKILL.md` for the memos saved in this run (never
   for no-memo leads: they have no pictures),
   so every memo page and Doc gets its pictures in the same run. If it cannot make images (no storage, no image
   credits), say so in the report and go on; the memos are saved. LinkedIn captures need the operator's Chrome: do
   them when Claude in Chrome is connected, otherwise list them in the report for `/images`.
9. Report one line per memo: the name, `page_url`, `doc_url`, images added, the seat's object and total cost. A null `doc_url` means Google failed; the memo
   is still saved and the Memos page has "Retry Google Doc".

## Offers whose memo is a proposal (`sends`)

Items from `list_unwritten` with `format` `sends` also carry their `targets` (1 to 30), each with its facts. The memo
is a whole proposal, laid out and written like Danilo's v16 proposal ([rules/proposal-voice.md](../../../rules/proposal-voice.md), [rules/proposal-parts.md](../../../rules/proposal-parts.md), [rules/proposal-seat.md](../../../rules/proposal-seat.md)), in the craft of
[the proposal-copywriting skill](../proposal-copywriting/SKILL.md). It is written in two passes: `memo-writer` (high effort) chooses, `seat-writer` (medium effort) expands. For them:
- Step 3, the plan: give the `memo-writer` the targets (id, position, name, title, company, `why`, whether it has a
  `linkedin_url`, facts with ids), the campaign's copy as in step 3 above, today's date, and say the format is
  `sends` and the mode is `plan`. It returns the
  buyer's parts in full and each seat's plan (`target_id`, `wave`, `hook`, `map_label`,
  `object`, `one_ask`, `card_to`, `cited_fact_ids`), plus `dropped`. Run at most 3 plans at a time. From here the hooks, the
  objects and the buyer's parts are locked: later steps expand them and never rewrite or second-guess them.
- Step 4: source every seat's object before the seats are written. Start one `object-sourcer` per 5 seats, in
  parallel, each with the offer id and its seats' objects (seat number, object name, plate, why it fits, the seat's
  `hook`, the company's city or region if known). Put each result into its seat plan's `object` (keep the
  plan's `plate`).
- Step 4b, the seats: split the plans into groups of 4 to 6 and start one `seat-writer` per group, all in the same
  message. Give each only what its seats need: the offer id, today's date, the campaign's copy, the fact sheet (the
  buyer's name, title and company, `market`, `waves`, `calendar.weeks`) and, for each of its seats, the plan with its sourced object and
  that target (id, name, title, company, `why`, whether it has a `linkedin_url`, facts with ids). Never the whole
  proposal or another group's facts. Each returns `seats`, `checks` and `dropped`. Put the proposal together: the
  plan's buyer parts, the seats in the plan's order (no `hook`), every `checks` merged, every `dropped`.
- Step 5: split the check. One `fact-checker` checks the frame ("check: frame") with the buyer's facts and the
  targets; one more checks each group of up to 5 seats ("check: seats 1-5"), with those seats' targets and every
  fact they cite. Every check gets the campaign's copy, as step 5 above. Run them in parallel and merge their verdicts, `unsupported` and `fields`. Every fact the memo or a
  seat cites needs a verdict.
- Step 6: redo only what failed, once, at high effort. The frame's failed facts, unsupported sentences and field
  problems go back to the `memo-writer` with its plan (mode `plan`). A failed seat goes to a new `seat-writer`
  started with effort `high`, on that seat alone, with its failed facts removed. When a failed fact is the one a
  seat's hook stands on, the `memo-writer` first picks that seat's new hook (or drops the seat), then the
  `seat-writer` at `high` expands it. Check again only the frame or the seats that changed (keep the verdicts of the
  rest), and tell the fact-checker which of their facts are already verified: it fetches only the new ones. If anything still fails, do not retry: skip the memo and report it for human review, naming the parts that
  failed and why.
- **Files and scripts, not conversation.** Every helper gets an input file and an output path in the lead's run
  folder; the scripts build the inputs and put the outputs together, each printing one line. Never write a helper's
  input by hand, never read a helper's output file yourself, and never write your own glue script. In order:
  1. `unwritten.json` (the lead's `list_unwritten` item, with its `fields`), `template-<campaign>.json` (from
     `get_email_template`, one per copy of its group) and `offer.json` (`node scripts/telltale.mjs list_offers --out
     <lead dir>/offer.json`: the campaign's `booking_url` and `cta`). Give the `memo-writer` plan these files (they
     are the campaign's copy); it writes `plan.json`. The scripts below put the same copy and booking link into
     every seat-writer's and fact-checker's input as `campaign`, so those helpers need nothing more.
  2. `node scripts/proposal-inputs.mjs <lead dir> objects` writes `objects-in-<a>-<b>.json`; one `object-sourcer`
     per file, output `objects-<a>-<b>.json`.
  3. `node scripts/proposal-inputs.mjs <lead dir> seats` writes `seats-in-<a>-<b>.json` (4 to 6 seats each, objects
     merged); one `seat-writer` per file, output `seats-<a>-<b>.json`.
  4. `node scripts/proposal-assemble.mjs <lead dir>` writes `draft.json`; then
     `node scripts/proposal-inputs.mjs <lead dir> checks` writes `check-in-frame.json` and `check-in-seats-<a>-<b>.json`;
     one `fact-checker` per file, output `check-frame.json` and `check-seats-<a>-<b>.json`.
  5. `node scripts/proposal-assemble.mjs <lead dir> --fix --send` applies the fact-checkers' replacement wording
     (`fix`), merges every check's verdicts and saves. It stops with exit 2 and names the parts to redo when a fact
     failed or has no verdict, and lists any fix it could not apply: only those go back to a writer (step 6). A
     redone seat's output is `seats-<n>-<n>.json` (it replaces the first version), a redone frame a new `plan.json`.
     Then rebuild with step 4 (`proposal-assemble.mjs <lead dir>`, then `checks`), run the fact-checker only on the
     input files holding the changed parts (telling it which facts are already verified), and run step 5 again.
  Writers read [rules/lessons-writing.md](../../../rules/lessons-writing.md) first.
- Step 7: save with `gift_ideas: []`, `sends` (without `dropped`), no `seat`, and verdicts for the buyer's
  and the seats' facts. If `save_memo` answers `invalid_input` (a wave without a seat, a calendar week not in
  `weeks`, a fact that is not that target's), fix only what it names and save once more.
- Step 8: images as for any memo (seat objects, handwritten cards, Part B's four tiles, seat 1's box opened,
  LinkedIn captures).
- Step 9: report the name, images added, `page_url`, `doc_url`, the number of seats and waves, the total cost, and any `dropped`
  targets.

## No-memo leads: only the lines

A lead whose `group.mode` is `no_memo` gets no proposal, no page, no Google Doc and no pictures: only its email lines,
fact-checked like any memo. It is the cheap arm of a memo vs no-memo test, so keep it cheap.

1. Batch the no-memo items, up to 5 per batch, all batches in the same message. Start one `memo-writer` per batch and
   say the mode is `lines`. Give it the offer id and, for each lead, the prospect (with its attributes), the facts
   with ids, its one target with that target's facts if it has one, its `fields`, the slots of its group's copies
   (step 2) and, once per batch, the campaign's copy (the full email copy of each attached campaign, `booking_url`,
   `cta`). Write the inputs to `<run folder>/lines-<a>-<b>.json` and give an output path. It returns, per lead,
   `true_detail`, `variables`, `cited_fact_ids`, plus `dropped`.
2. One `fact-checker` per batch, told `check: lines`, with the drafts, every cited fact (id, claim, source_url,
   quote), the prospects, the fields, the offer id and the same campaign's copy. It returns per lead `verdicts`, `unsupported` and `fields`.
3. A lead with a `failed` verdict, an `unsupported` line or a field problem goes back to `memo-writer` once (mode
   `lines`, that lead alone, its failed facts removed), and is checked again for its new facts only. Still failing:
   skip it and report it for human review. A lead whose line needs a target but has none: skip it and say so.
4. Save each lead with Telltale `save_lines` `{ "lead_id", "true_detail", "variables", "cited_fact_ids",
   "checker_report": { "verdicts" } }`; from a script, `node scripts/telltale.mjs save_lines --args <file> --out
   <file>`. If it answers `invalid_input` (a line over max_length, a missing field, a slot it breaks), fix only what it
   names and save once more. The lead is ready to push at once.
5. Report one line per lead: the name, "lines saved", each line (`key: value`).

The operator can later ask for a no-memo lead's full proposal (the web UI's "Write the full proposal"): `/revise` does
it.

## Fill a line added later

When a written field is added after leads were written ("add line6 to the ones already done", or the push preview
says leads are held for a missing field), write only that line for the leads that lack it, from the facts already
saved: no new research, no new memo, no new pictures. Pushed leads keep what was sent and are not touched.

0. Ask first, in plain words: "<n> people in <group> are missing the line <field>. Write it from what we already
   found about them?" (The push preview's `fill` count gives n.)
1. Find the group (Telltale `list_groups` with the folder). Call Telltale `list_missing_fields` with `{ "group_id",
   "keys": [<the field keys>], "limit": 25 }`. It returns `fields` (the lines to write), `templates` (the group's
   copies) and `leads`, each with `lead_id`, `memo_id`, `missing`, current `variables`, `facts` and `targets`. None:
   say every lead has the line and stop. Get the slots as step 2 does.
2. Batches of up to 5 leads, one `memo-writer` each, mode `lines` with `fill`: per lead the prospect, facts, targets,
   current `variables` and the `missing` keys; the `fields`, the slots and the campaign's copy (`templates`, and
   `booking_url` and `cta` from `list_offers`). It writes only the missing keys.
3. One `fact-checker` per batch, told `check: lines`, `fill`, with the same campaign's copy. Facts the memo already cites were verified before
   (Telltale `get_memo` `version.checker_report`): tell it so; it fetches only the new ones. Redo a failure once, as
   above.
4. Save each lead with Telltale `save_variables` `{ "lead_id", "variables": <only the new keys>, "cited_fact_ids",
   "checker_report": { "verdicts": <new facts only> } }`. The memo, its page, Doc and pictures stay as they are.
5. Repeat until `list_missing_fields` returns no lead you have not tried. Report the count filled per field, and name
   any lead whose saved facts could not carry the line.

More than 3 leads to fill: run them in waves (CLAUDE.md), `node scripts/run-waves.mjs --offer <offer id> --group
<group id> --fill <field keys> --leads <n>`.

A memo (or a no-memo lead's lines) is live and pushable as soon as Telltale accepts it. Pushing is `/push` or the web
UI, never part of /write.
