---
name: research
description: Research new Telltale leads, one true sourced detail each, with parallel researcher agents. Use when the user types /research.
argument-hint: "[how many, default 10, max 25] [folder name] [group: memo or no memo] [offer id]"
disable-model-invocation: true
---

Arguments: `$ARGUMENTS` (count, default 10, max 25; optional folder name; optional group, such as "the no-memo
group"; optional offer id).

Offer: use the offer id from the arguments if one was given. Otherwise call Telltale `list_offers`; if it
returns one offer, use its id, and if it returns several, show them and ask which one. Reach Telltale's data only
through the Telltale tools (and `scripts/lead-file.mjs` to read lead files). Never query a database
or look for ids anywhere else. If a tool is missing or fails, stop and report it.

Folder (optional): if the arguments name a folder, call Telltale `list_folders` with the offer and match it by
name. Names need not be unique: if several match, show them (kind, filter or file, date made) and ask which one.
Pass its id as `folder_id` to every tool below that takes one, so only that folder's leads are used.

Group (optional): a folder's leads are split into groups, each `memo` (a full memo and its link) or `no_memo` (only
the email lines). If the arguments or the operator name one ("the no-memo ones"), call Telltale `list_groups` with the
folder and pass the group's id as `group_id` to `claim_leads`. Without one, every group's leads are claimed together:
each lead says its own mode.

1. Call Telltale `claim_leads` with `{ "offer_id": <offer>, "limit": <count> }` (and `folder_id`, `group_id`). It returns each `lead_id`
   with its prospect (name, company, website, attributes such as `linkedIn`, `city`, `icp`), `known_facts`, its
   `mode` (`memo` or `no_memo`) and `needs_targets` with `max_targets`.
   If it returns none, say there are no new leads and stop.
   **Find the missing emails first** (see "Leads with no email" below), then research only the leads still in play.
   **Lead fields.** Call Telltale `list_fields` once with the offer id. The lead fields to fill are the active fields
   of kind `lead` other than `linkedIn` (the campaign's own, so a custom field added later is included) whose scope
   is every group (`group_id` null) or the lead's own group. For each
   lead, its `fields_to_fill` are those whose value is empty in the prospect's attributes (by the field's
   `source_key`), each with `key`, `instruction` and `example`.
   **Targets only when needed.** Research targets (the people at accounts) only for a lead whose `needs_targets` is
   true, and never more than its `max_targets`: a `memo` lead of a proposal campaign (up to 30, the section below),
   or a `no_memo` lead whose group has a line that names one person (1, see "No-memo leads"). Any other lead is
   researched on its own facts alone.
2. Research in waves of at most 5 leads. For each lead in a wave, start one `researcher` agent in the same
   message (so they run in parallel). Give it: `lead_id`, full name, company, website, city, icp, title, the LinkedIn URL
   (as a pointer only), the claims in `known_facts` so it does not repeat them, and its `fields_to_fill`.
3. Each researcher returns JSON `{ "lead_id", "facts": [...], "attributes": {...}, "no_detail_reason" }`. For each lead:
   - If `attributes` is not empty, call Telltale `set_lead_attributes` with `{ "lead_id", "attributes" }` (also for a
     lead with no detail). It fills only empty fields; a field nobody found stays empty, which is fine.
   - If `facts` is not empty, call Telltale `save_facts` with `{ "lead_id", "facts" }`. If it answers with
     an `invalid_input` error such as "fact 2 has no quote", drop the facts it names and save the rest once more.
     If nothing is left, treat it as no detail.
   - Otherwise call Telltale `mark_no_detail` with `{ "lead_id", "reason": no_detail_reason }`.
4. Report one line per lead: the name, its group ("memo" or "no memo"), then "researched (N facts)" or "no detail:
   <reason>", and the lead fields it filled ("filled: industry, city").

## No-memo leads (`mode` `no_memo`)

A no-memo lead gets only its email lines, never a proposal, so it needs only its own facts: one true, sourced detail
the lines can rest on. Research it as steps 2 and 3 say (the same email check and 8-search limit as the proposal
section below; a lead with only a `company` fact goes on with it), with no `account-picker` and no targets.

Only when its `needs_targets` is true (its group has a line that names one person, like a seat teaser):
a. `researcher` on the lead as above; keep its facts and save its `attributes`.
b. `account-picker` told `max_targets` 1, with the lead's name, title, company, website, `industry` and `size_tier`
   and the usual GetLeads budget: it returns the single best person.
c. `researcher` on that one target, as step (c) below.
d. Telltale `save_research` with `{ "lead_id", "targets": [<the one target, position 1>], "facts" }`. With no target
   left that has a fact, save the lead's own facts with `save_facts` and report "no target found" (its line that needs
   one stays unwritten until a target is found).

## Leads with no email

We keep only leads with an email and a LinkedIn URL, so settle both before step 2 (and before step (a) of a
`sends` offer). A claimed lead with no `linkedin_url` is not researched: report it as "no LinkedIn URL: held" (it is
left claimed and goes back to `new` on its own). For every claimed lead whose prospect has no `email`:

1. If the GetLeads tools are not connected, do not research these leads and do not remove them: say the lookup could
   not run.
2. Ask once before the first lookup: "GetLeads can look up the email of <n> leads without one: up to <n> credits
   (one per email found, none when nothing is found). OK?" A no means those leads are not researched and not removed.
   Never ask again in the run.
3. Call `getleads_get_emails_from_linkedin_batch` with the leads' `linkedin_url`s (at most 50 per call), and
   `limit_per_item` 3 so a work address is not crowded out by personal ones.
4. For each lead, take the first **work** email in the result. If there is none, take the first **personal** email
   (`data.personal_emails`). Call Telltale `set_lead_email` with `{ "lead_id", "email" }`. A `conflict` answer (the
   email belongs to someone else in Telltale, or was removed on request) counts as no email: try the next address, then
   give up on the lead.
5. When GetLeads finds nothing, look on the web as `/source` step 6 says (the person's and company's sites,
   GitHub, their LinkedIn contact info in Chrome). Save only an address you can point to.
6. Still none: call Telltale `mark_no_detail` with `{ "lead_id", "reason": "no email found" }` and do not research it.
7. Report one line per lead: "email found (work)", "email found (personal)" or "no email found", and the
   credits used.
8. **Remove the leads with no email**, once, at the end of the run. Name them and ask: "Remove <names>? No email was
   found. This permanently deletes each person from Telltale, in every campaign, and blocks their LinkedIn URL from
   being imported again." After a yes, call Telltale `remove_person` with `{ "lead_id", "confirm": true }` for each
   named lead. Without a yes they stay as `no_detail`: never written or pushed.

Bounce checking happens later, in `/push`. A personal address is saved so the person can be researched, but
`/push` keeps it off Instantly: that person is reached through Sendr.

A lead that already has an email costs nothing here. Never guess an address from a name and a domain, and never
save one the lookup did not return.

## Offers whose memo is a proposal (`sends`)

If the offer's `memo_format` (from `list_offers`) is `sends`, each `memo` lead (its `needs_targets` true) needs the
lead's own facts and 1 to 30 targets: the people at their accounts who get a seat on the proposal. A `no_memo` lead
follows "No-memo leads" above instead (the 8-search limit below still applies). Work in waves of at most 5 leads, and claim
each wave just before researching it (`claim_leads` with `limit` 5, or the wave's `lead_ids`), since a lead takes
longer.

**GetLeads budget.** GetLeads plan credits are not a constraint (Unlimited plan, see MEMORY.md): give
`account-picker` a budget of 300 records per lead, whatever the offer's `target_credits_per_lead` says (0 there
still means web only), and do not ask. Wallet cash (`verify_emails`) is separate and still gets a quote and a yes.

**Seats.** The minimum is 29 per proposal, the cap 30 (the picker aims for about 40 candidates so losses still leave
29; if it returns under 29, send it back once with the accounts already tried, to find more). No set number of accounts and no cap per account: the picker takes every
account that fits and every person there who matters to the sale, up to the app's 30 seats (the best 30 when more
qualify). Under 29, it keeps looking before it stops. A proposal that still ends under 29 is not refused: report the
lead with its seat count and why, and never pad it with people who do not belong on it. A person with nothing
personal online keeps their seat on their account's news plus their confirmed role (a `company` fact).

**Every lead goes on, cheaply.** "Research N leads" means N leads with an email, a LinkedIn URL and at least one
fact: keep claiming waves until N are researched or the folder runs out (say so). Never skip a lead for its title, company size or industry: the folder is what the operator chose, and every lead in
it gets a memo. Every lead here already has a company email and a LinkedIn URL, and that is enough to know who they are and where they work:
no public page naming the person is **never** a reason to skip them. Tell the researcher (a) to look at the company's own
site (team, news, blog), press releases, podcasts and conference pages first, and to stop after 8 searches. If it finds
nothing personal, it returns a `company` fact (the company's own news or what it sells, with its page and quote) and
the lead goes on with that and their confirmed role, exactly like a seat with nothing personal. Only a lead with not
even a company-level fact is `mark_no_detail`, and then only after the 8 searches. Company size, title and industry are
never a reason to skip a lead. Run (b) for every lead that has at least a company fact.

For each lead in the wave:

a. `researcher` on the lead, as in step 2 (with its `fields_to_fill`), told to look first for a timing signal (a round,
   a new role, open sales roles; `/source` names the one its filter used). Keep its facts; do not save them yet. Save
   its `attributes` now with Telltale `set_lead_attributes`, as in step 3.
b. `account-picker` with the lead's name, title, company, website, `industry`, `size_tier` and the GetLeads budget
   for this lead. It returns `sells_to`, 1 to 30 `targets` (each with the page that names them, maybe a
   `linkedin_url` and a first fact) and `getleads.records_bought`. Add that to the run's credit count.
c. `researcher` on each target, at most 10 at a time in parallel: name, title, company, the naming page, the
   `linkedin_url` as a pointer only, and the first fact. A target's facts are the picker's first fact plus the
   researcher's.
d. Drop a target left with no fact, or whose only fact is their title (an account-news fact with their confirmed
   role counts). If fewer than 30 are left and the picker said more qualify, ask `account-picker` once for more
   (tell it who is kept), then research them.
e. With at least one target that has a fact: call Telltale `save_research` with `{ "lead_id", "targets", "facts" }`
   (targets in positions 1 to N in the picker's order, each with `name`, `title`, `company`, `company_domain`,
   `linkedin_url`, `why`, `source_url` and `facts`; `facts` the lead's own), which saves both and marks it
   researched. A fact's `kind` is one of `role`, `company`, `achievement`, `content`, `other`. **By script, never by
   hand:** give the helpers these output paths in the lead's run folder: `researcher.json` (a), `targets.json` (b),
   `target-<position>.json` (c, the picker's position). Then `node scripts/research-save.mjs <lead folder> --send`
   does (d) and (e) in one step: it merges each target's facts, drops the targets (d) drops, saves, and prints one
   line (kept, dropped, GetLeads records, the picker's shortfall). Do not read those files yourself. **Exit 3 means
   GetLeads did not answer the account-picker: hold the lead.** Save nothing, write nothing, and report it as held
   ("GetLeads was down"); it goes back to new by itself after 30 minutes. Check GetLeads (`getleads_health`) before
   the next lead, and stop the run while it fails. Exit 2 means the
   lead itself has no fact, or no target has one: call Telltale `mark_no_detail` with what is missing ("no target
   with a true detail: …").

Research agents never fetch linkedin.com; a `linkedin_url` is kept only for `/images`, which captures the profile in
the operator's own browser.

Report per lead: "researched (N facts, M targets, K GetLeads records)" or "no detail: <reason>".

Never invent, merge or reword a quote; a fact the researcher could not quote is dropped. If you stop part way,
leads still claimed go back to `new` after 30 minutes on their own.
