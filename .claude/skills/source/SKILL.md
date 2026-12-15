---
name: source
description: Build a GetLeads filter in Telltale (sourcing_filters, count_leads), make its folder (create_folder) and export it after one yes (start_sourcing_run), then research and write the new leads in one go, and report whether GetLeads gives enough for one true detail per person. Use when the user types /source.
argument-hint: "[who to pull, in words, a folder name, or a sourcing run id] [rows, default 25] [offer id]"
disable-model-invocation: true
---

Arguments: `$ARGUMENTS` (who to pull, in plain words, for example "VPs of sales at US fintechs, 50 to 500 people";
or the name of a filter folder to run again; or a sourcing run id to research the leads an earlier run imported;
optional number of rows, default 25; optional offer id).

Offer: use the offer id from the arguments if one was given. Otherwise call Telltale `list_offers`; if it
returns one offer, use its id, and if it returns several, show them and ask which one. Reach Telltale's data only
through the Telltale tools. Never query a database or look for ids anywhere else. If a tool is
missing or fails, stop and report it.

## Telltale does the GetLeads part

Telltale holds the GetLeads key and the ledger of everyone it ever exported, across every filter and campaign. Every
lead comes in through a **folder**: a filter folder holds one GetLeads filter (one folder per filter in a campaign,
locked after its first run) and the people its runs import. The web UI's New folder page (Leads → New folder) builds
the same filters; Claude reaches them as:
- Telltale `sourcing_filters`: every control in Sales Navigator's sections, each dropdown with its `options`
  (Sales Navigator's values, each mapped to the GetLeads values it searches), the dropdown values GetLeads cannot
  match (`hidden`) and the Sales Navigator filters it cannot search (`unmapped`). Free.
- Telltale `count_leads` with `{ "filter", "offer_id" }`: the live count (free) and `history`, what earlier runs of
  the same filter exported into that campaign (each campaign has its own no-repeat list; without `offer_id` the history
  is empty). `status: "counting"` means GetLeads is still counting: call it again with the `count_id`.
- Telltale `list_folders` with `{ "offer_id", "include_archived": true }`: the campaign's folders, each with its
  `filter_hash`, funnel and latest run.
- Telltale `create_folder` with `{ "offer_id", "kind": "filter", "name", "filter", "idempotency_key" }`: makes the
  folder. Folders are flat and names need not be unique.
- Telltale `start_sourcing_run` with `{ "folder_id", "idempotency_key", "rows", "expected_total", "confirm": true }`:
  exports the folder's filter and imports into the folder. It spends GetLeads credits, so it sits on Claude Code's
  ask list.
- **Idempotency keys** (8 to 100 letters, digits, `-`, `_`, `:`): make one when you decide to make a folder and one
  when the operator says yes to a run, for example `src-2026-12-12-vp-sales-fintech-7f3a` and
  `run-2026-12-12-vp-sales-fintech-7f3a`. Send the same key again if you retry that call (a timeout, a network
  error): a repeat returns the folder or run already made, so nothing is made or spent twice. Never reuse a key for
  something else.
- Telltale `get_sourcing_run`, `list_sourcing_runs`, `resume_sourcing_run`.
- **The split.** Every folder's leads are dealt into groups: `memo` (a full memo and its link) or `no_memo` (only the
  email lines). A new folder starts as Memo only. Telltale `save_groups` with `{ "folder_id", "preset" }`
  (`memo_only`, `no_memo_only`, `split_50_50`) or `{ "folder_id", "groups": [{ "name", "mode", "percent" }] }`
  (custom, percents total 100), and an `idempotency_key`, sets it; each person is dealt at random on their own, and
  a person keeps their group once research starts. Telltale `list_groups` shows a folder's groups and counts.

This skill never calls the GetLeads connector's `export_contacts` or its enrichment tools: every export goes through
`start_sourcing_run`, so no person is exported twice into the same campaign. Another campaign may export (and pay
for) people this one already has.

## Steps

1. **Build the filter (free).** Call Telltale `sourcing_filters`. Turn the arguments into a filter whose keys are its
   control keys and whose dropdown values are option `label`s (Sales Navigator's words), not guesses. Read "Who reads
   the memo" in `offers/<offer id>.md` for who fits. If the ask needs a filter in `unmapped` (for example open sales
   roles), leave it out and say so in the report; never fake it with a title or keyword. If the arguments are a run
   id, skip to step 5 with that run. If they name a filter folder, take its `filter` from Telltale `list_folders`
   and count it (step 2); the run goes into that folder.
2. **Count (free).** Call Telltale `count_leads` with the filter and the campaign's `offer_id`, and again with its `count_id` while it says
   `counting`. Note `total` and `history`. If `history.running_id` is set, this filter is running now: report it and
   stop. If `history.runs` is above 0 and `history.remaining` is 0, every lead of it was exported already: report the
   last run and stop. If `history.runs` is above 0, the run exports what remains (Telltale ignores `rows`).
   Then call Telltale `list_folders` with `include_archived: true` and look for a `filter` folder whose
   `filter_hash` is count_leads' `filter_hash`: that folder already has this filter, and the run goes into it (an
   archived one must be unarchived first: ask). Otherwise a new folder will be made.
3. **Ask once.** Show the filter in plain words, the count, what earlier runs exported, and the filters you could not
   use. Then ask: "Export <rows> leads from GetLeads for up to <rows> credits into <campaign> · folder <folder name>
   (new, or the one that has this filter), then research and write <n> of them?" (`<n>` = the rows, at most 120 in one run; the rest stay new for a later `/run`). For a `sends`
   offer, add: "…, plus the GetLeads records account-picker needs to find every relevant person per lead (Unlimited plan,
   no cap)"; skip this when the offer's `target_credits_per_lead` is 0 (web only).
   **The split, in the same message.** For a new folder, add who gets a memo, with your suggestion first: "Memo only
   (everyone gets a memo), No memo only (only the email lines), 50/50, or your own percents?" Suggest Memo only
   unless the campaign is a memo vs no-memo test (then 50/50). For an existing folder, say its split (Telltale
   `list_groups`) and change it only if the user asks. No-memo people cost less: research of the person only, a
   few lines, no proposal or pictures. Only if `.telltale/image-generator.txt` does not exist yet, ask in
   the same message which image generator to use (the choices are in [rules/image-generator.md](../../../rules/image-generator.md); BytePlus Seedream
   5.0 flash is the suggestion) and create that file with the answer. This is the only question
   in the run. A yes covers every step below; an answer with another filter or number replaces it.
   Do not spend credits before a yes.
4. **Export.** Without a folder from step 2, call Telltale `create_folder` with `{ "offer_id", "kind": "filter",
   "name": "<filter in a few words>", "filter": <count_leads' filter>, "idempotency_key": <a new folder key> }`. A
   refusal naming another folder means it already has this filter: use that folder.
   If the user chose a split other than Memo only (or a change to an existing folder's), call Telltale `save_groups`
   with the `folder_id`, the preset or the groups, and a new idempotency key, before the run, so the people are dealt
   as they arrive. A refusal (a group with people already researched cannot change its kind) is reported as it is.
   Call Telltale `start_sourcing_run` with `{ "folder_id", "idempotency_key": <a new run key>, "rows",
   "expected_total": <count_leads' total>, "confirm": true }`. A conflict saying the count changed means the
   audience moved: count again and ask again.
   Then call Telltale `get_sourcing_run` with its id about every 30 seconds until `status` is `done` or `failed`
   (exports take minutes). If it says `stalled`, call Telltale `resume_sourcing_run` once.
5. **Find the run's leads.** Call Telltale `list_leads` with `{ "offer_id", "folder_id": <the run's folder_id>,
   "status": "new" }`. These are the folder's new leads (this run's, and any an earlier run left new); take the
   first `<n>`. If none are new, report and stop.
6. **Missing email or weak website? Find them yourself.** A lead without an email was imported by its LinkedIn
   URL. We keep only leads with both. The goal is the person's real work email and their own website (not a hosting address like `*.vercel.app` when a better one
   exists). How you get them is your call: web search, the company's and the person's own sites, GitHub (profile,
   commits), talks, podcasts, directories, and the LinkedIn URL. To read a page's text, `defuddle parse <url> --md`
   ([defuddle](../defuddle/SKILL.md)) is cleaner than WebFetch. WebFetch and defuddle only get LinkedIn's login wall, so open the profile in the
   operator's Chrome with Claude in Chrome when those tools are available, and read its contact info and website
   (never click Connect, Follow or Message). Two limits only: no paid lookups beyond the credits the operator agreed
   to, and every email comes from somewhere you can point to. If the best you have is an inference (say, the
   company's published address pattern applied to the name), say so and let the operator confirm it. Save a found
   email with Telltale `set_lead_email`. A lead still without one goes to step 7, whose "Leads with no email" section
   tries GetLeads; with none found it is not researched or written, and is removed after the user's yes (ask at the
   report, step 10, so the run is not interrupted).
7. **Research.** Follow `.claude/skills/research/SKILL.md` (for a `sends` offer, its "proposal" section, with the GetLeads budget agreed in step 3, so it does not ask again), but in step 1 call Telltale `claim_leads` with
   `{ "offer_id", "lead_ids": <the run's lead ids> }` instead of a limit, 25 ids at a time (5 at a time, one wave each, for a `sends`
   offer), until every lead of the run is claimed. Give each researcher the person's title and the filter's
   timing signal when it had one (changed jobs, years in position), so it looks for that first.
   Each claimed lead says its group: a no-memo lead is researched on its own facts only (the research skill's
   "No-memo leads").
8. **Write.** Follow `.claude/skills/write/SKILL.md` with limit 25, and write only the items whose `lead_id` is in
   the run; repeat until every researched lead of the run has a memo (or, in a no-memo group, its lines) or was
   skipped.
9. **Images.** `/write` step 8 already made the pictures of every memo it saved; do not run `/images` again. Carry
   its images-added count and anything it could not make into the report.
10. **Report.**
    - The run: its name, the filter in plain words, the count, rows exported, new, skipped as duplicates (people
      exported before by any filter, or already in Telltale), unusable rows, and the filters left out.
    - The split: how many people went to each group.
    - One line per lead: name, group, what GetLeads gave (title, LinkedIn, website: yes or no), where the email came
      from (GetLeads, a web page, or none yet), the research result ("N facts", or "no detail: <reason>"), and the memo
      (`page_url`, or "lines saved" for a no-memo lead; the writer's `fit` when off-target, or why it was skipped).
    - Totals: credits spent (rows exported, plus account-picker's records for a `sends` offer), emails found on the
      web, researched, no detail, memos saved, off-target, and the seats' total cost from Telltale `list_seats`.
    - **Verdict:** memos saved ÷ leads researched; whether the no-detail leads lacked a LinkedIn URL or website;
      whether the writer found leads off-target. One sentence: keep this filter, change it (say which control), or
      drop it.
    - End with: the folder is in the web UI's Leads page, with its funnel and runs; its ready leads can be pushed
      with `/push <folder name>` or from the folder's Push button.

Stop at the first step that fails and report it. `/source` never pushes; pushing is `/push`, after the user's yes.
