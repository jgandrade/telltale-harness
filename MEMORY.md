# Memory

Shared, committed memory for every agent and person working in this repo. Loaded at session start through
[CLAUDE.md](CLAUDE.md). Answers: *what have we already decided or learned, how sure are we, and where did it come
from?*

## Rules

1. **Memory is never evidence.** Nothing here may support a fact in a memo. Only researched facts with sources are
   evidence. Memory routes work; it proves nothing about a person.
2. **Every row has a status and a source.** `confirmed`: the user decided it, or it was read in the code or the
   data. `secondary`: someone else said it. `unverified`: believed, not checked.
3. **Dates are absolute** (2026-12-10, not "yesterday").
4. **Correct, don't append contradictions.** When a decision changes, update its row and say what it replaced.
5. Add a row only when the user tells you something durable or decides something, in one line. Pipeline runs
   never edit any other note in the vault ([graph-spec.md](graph-spec.md)).

## Decisions

| Decision | Status | Source | Recorded |
| --- | --- | --- | --- |
| No memo approval step: a memo that passes the fact-checker and `save_memo`'s source rules is `ready` and pushable. "Rewrite with note" holds a lead until `/revise`. | confirmed | the user | 2026-12-09 |
| No memo view or open tracking. The public page records nothing; never add it back. | confirmed | the user | 2026-12-09 |
| MCP covers every app question and action. `push_leads`, `retry_push_batch` and `remove_person` need `confirm: true` and the operator's yes. | confirmed | the user | 2026-12-09 |
| Operator skills find the offer through `list_offers`, never the database. | confirmed | the user | 2026-12-09 |
| Pictures: one per gift idea, the gift made real. The operator picks the generator once, in `.telltale/image-generator.txt` (not in the vault). | confirmed | the user | 2026-12-10 |
| The card on a proposal seat is a generated photo of the handwritten card, not text drawn by the app. | confirmed | the user | 2026-12-10 |
| We keep only leads with both an email and a LinkedIn URL. A lead whose email cannot be found is not researched or written and is removed (`remove_person`, after the operator's yes); a row with no LinkedIn URL is not imported. Replaced "a lead without an email is researched and written; only pushing waits". | confirmed | the user | 2026-12-14 |
| Finding a missing email or website is left to Claude's judgement (web, the person's sites, GitHub, LinkedIn in Chrome), within the agreed credits. | confirmed | the user | 2026-12-10 |
| A named person is looked up in GetLeads first (`search_contacts`, limit 1 to 3), then LinkedIn in Chrome, then the web, without asking. | confirmed | the user | 2026-12-10 |
| Leads are sourced with Telltale's filter builder (Sourcing page; MCP `sourcing_filters`, `count_leads`, `start_sourcing_run`), Sales Navigator's filters mapped to GetLeads; filters GetLeads cannot search are left out, never faked. Replaced the per-offer plan (`get_sourcing` / `save_sourcing`), removed 2026-12-11; credits per lead for account-picker are the offer's `target_credits_per_lead`. | confirmed | the user | 2026-12-11 |
| The Sourcing builder has Sales Navigator's Lead and Account filters (from the operator's "Sales Navigator Filters" and "Sales Navigator Dropdowns" spreadsheets) as real dropdowns of Sales Navigator's own values, plus four extras: has a work email, email status, state and city, account keywords and HQ city. A value GetLeads cannot match is hidden (listed under "what GetLeads cannot search"); a Function that GetLeads files under a broader department maps to it (Accounting → Finance & Accounting), and the dropdown shows the match. | confirmed | the user | 2026-12-11 |
| No person is exported twice: every run is recorded by its normalized filter hash, every exported person in a ledger (LinkedIn ID, then URL, then email) across all filters; exports go in disjoint `where_sql` slices, and people with no LinkedIn ID are included. `start_sourcing_run` spends credits and needs the operator's yes. | confirmed | the user | 2026-12-11 |
| `memo_url` (Instantly and Sendr) is always the memo's Google Doc link, never the web page or any Telltale link or redirect (readers must not see it was AI-generated); a memo whose Doc is not made yet is held from pushing as missing `memo_url`. Leads pushed before 2026-12-11 keep the page link. | confirmed | the user | 2026-12-11 |
| Telltale reaches Claude as the claude.ai connector "Telltale-web MCP"; the repo has no `.mcp.json`. | confirmed | the user | 2026-12-10 |
| The operator rules live in this Obsidian vault (repo root), one rule per note, modelled on the nledaily knowledge vault. | confirmed | the user | 2026-12-10 |
| The vault uses the Obsidian skills from nledaily (obsidian-markdown, obsidian-bases, json-canvas, defuddle); graph-spec.md overrides them. | confirmed | the user | 2026-12-10 |
| "Offer" is shown as "Campaign" in the web UI (the Push flow says "Telltale campaign" and "Instantly campaign"); code, API and MCP names stay `offer`. | confirmed | the user | 2026-12-10 |
| Each campaign gets an email template; written lines (line4, line5) must read right in every enabled variant. | confirmed | the user | 2026-12-10 |
| Importing from Instantly can create a new Telltale campaign (`create_offer`, sidebar "+ New campaign"); it starts with only email, first_name, last_name, company_name, website, linkedIn and memo_url; every other field is added on purpose (`save_field`, or the template import). | confirmed | the user | 2026-12-10 |
| The email template is imported from Instantly on demand or typed in the web UI; Telltale never writes copy back. | confirmed | the user | 2026-12-10 |
| A lead keeps only the attributes its campaign has lead fields for; an import drops other columns and reports them. | confirmed | the user | 2026-12-10 |
| Deleting a campaign is in the web UI only (Settings → Campaign), never an MCP tool; the operator types the campaign name, and it deletes the leads, memos, Docs and pushes with it (people stay). Replaced "a campaign with leads cannot be deleted". | confirmed | the user | 2026-12-10 |
| Any campaign can be reader or sends; the memo format changes in Settings → Campaign (web UI only) until the campaign's first memo. | confirmed | the user | 2026-12-10 |
| Proposal (`sends`) memos follow Danilo's "Tekion × Creative Outbound · for Rob Glenn · v16" PDF: its page layout (web page and Google Doc) and its writing (short one-line paragraphs, "Why I picked …", three bets with numbers and dates, yellow for anything unconfirmed). Replaced the earlier v8 layout. | confirmed | the user | 2026-12-10 |
| Proposals may name Ryan and Amex (the quick win), quote other teams only in "Other teams have run this play" with sources, and state the price ($2,000 per rep per year, 50-rep minimum, 0.25 held meetings per rep per month or a full refund). Replaced "never name the company" and "the memo never mentions the fee". | confirmed | the user | 2026-12-10 |
| Proposals use memo template v16 only: up to 30 seats in waves. Memo template v17 (top 10 people in the top 3 segments, segment intros, one yes for all; `lead_segments` and `targets.segment`) was dropped; migration 0018 moves v17 campaigns to v16 and drops its tables. Replaced "a proposal is the top 10 people in 3 segments (v17), the default for new campaigns". | confirmed | the user | 2026-12-12 |
| Proposal copy follows the `proposal-copywriting` skill (`.claude/skills/proposal-copywriting/SKILL.md`), learned from Danilo's v16 PDF: its moves, plates, AE emails and checklist. memo-writer and seat-writer read it; the vault rules still decide what may be said. | confirmed | the user | 2026-12-14 |
| Danilo's "Creative Outbound - Master memo prompt (v3, with design spec)" is the source for the proposal workflow, the seat schema, the QA checks and the Doc's design spec. It is not in the repo; its rules live in the vault notes, the agents and the template. | confirmed | the user | 2026-12-10 |
| Every proposal has the cover footnote (v16's "¹ We're buying the real screen…"), worded by how seat 1's piece is bought (hunt, made to order, in stock, in their name) with its backup. Replaced "a footnote only when seat 1 is a hunt". | confirmed | the user | 2026-12-14 |
| The TL;DR's total carries a 20% buffer ("including a buffer for vintage pieces that come in pricier"); dropping a line over $2,000 drops its buffer too. | confirmed | the user (master prompt v3) | 2026-12-10 |
| Each proposal seat has two Google Doc comments in Danilo's voice (on the name; on "Why I picked …"), written as `comment_name` and `comment_why`. | confirmed | the user (master prompt v3) | 2026-12-10 |
| A proposal's fixed lines (letter, TL;DR, quick win, other teams, roles, packing, price, the ask, Part B's fixed text) live in the app's template (the app's `proposal-template.ts`); the writer writes and saves only the buyer's parts (`ProposalWritten`), to save tokens and time. | confirmed | the user | 2026-12-10 |
| Proposals use v16's type: Instrument Sans throughout (Caveat only for hand lines), yellow #ffe499 for unconfirmed lines, the "👉 All I need from you" line v16 blue #0000ff, bold and underlined. The Google Doc is built from v16's own docx markup and is pageless. Replaced "the All I need line bold rust #b85c38 with no underline" and the master prompt's "US Letter, each section and seat on a new page". | confirmed | the user | 2026-12-11 |
| A proposal page and Doc show only the template's sections, in v16's order; internal parts (seat plans, buy list, scoreboard, sources, written fields, revision, checks) are shown in the Telltale web UI only. The writer never adds a section. | confirmed | the user | 2026-12-11 |
| Each memo version stores its whole page as one section record (`memo_versions.page`), filled from the campaign's memo template; the page and the Doc render from it. Admins edit every line per memo (Memos → Edit sections) and can make a memo from the template for a lead; a writer `/revise` starts from the writer's parts and does not keep admin edits. | confirmed | the user | 2026-12-11 |
| Memo templates are a registry in the app (`memo-templates.ts`; v16 only since 2026-12-12); each campaign picks one (`offers.memo_template`, Settings → Campaign), so a new template is available to every campaign. | confirmed | the user | 2026-12-11 |
| Memo Google Docs are shared as "anyone with the link can comment", so clients see Danilo's seat comments (Google hides comments from viewers). A proposal's open questions are Telltale-only (web UI, `get_memo`), never Doc comments. Every Doc save makes a new Doc and deletes the old one (a Word file's comments cannot be removed from a Doc), so the Doc link changes on each save until the lead is pushed; once a push has uploaded the lead, its Doc is locked as sent (later saves change only the Telltale page, `doc_locked`). No redirect. Replaced "read-only with anyone who has the link" and "open questions are Google Doc comments only". | confirmed | the user | 2026-12-14 |
| Google Doc comments show the Google account that ran `pnpm google:auth`; they must be Danilo's, so that account is Danilo's. | confirmed | the user | 2026-12-10 |
| Sendr (api.sendr.io, `SENDR_API_KEY`) is the LinkedIn channel; it sits beside Instantly (email), not in place of it. | confirmed | the user | 2026-12-10 |
| Pictures are made on Higgsfield with Seedream 4.5 (`seedream_v4_5`), paid in credits (`use_unlim: false`): the plan's unlimited models are unlimited on the Higgsfield website only, not through the connector. Replaced "Google Gemini through `GEMINI_API_KEY`"; Google is no longer a choice. | confirmed | the user | 2026-12-11 |
| Every pipeline step runs on Claude Sonnet 5.5. Effort: `memo-writer` high (the hooks and gifts, the letter, the ask); `researcher`, `account-picker`, `object-sourcer`, `seat-writer` and `fact-checker` medium. A proposal is planned by `memo-writer`, then 4 to 6 seats per `seat-writer` in parallel; hooks are locked once chosen. A failed piece is redone once at high effort, then flagged for human review. Temperature is left at its default. Replaced "every agent on Opus 5.5 at high effort". | confirmed | the user | 2026-12-11 |
| Sourcing runs stay on Vercel and continue themselves: a worker that runs out of its 300 s hands the run to a new worker through the app's own resume route (MCP token), for up to 6 hours. Trigger.dev was considered and left out for now. Slice counts GetLeads cannot finish are estimated, never waited on. | confirmed | the user | 2026-12-11 |
| `/research` finds a missing email through GetLeads (by LinkedIn URL; work email first, then personal), then the web, before researching; a lead with none found is marked `no_detail` ("no email found") and removed after the operator's yes. | confirmed | the user | 2026-12-14 |
| Proposal seats' internal notes (`when`, `true_thing`, `one_ask`, `talk_about`, `dont`, `how_sure`) are not written: no page or Doc shows them, so `save_memo` takes them as optional. | confirmed | the user | 2026-12-11 |
| A revision fact-checks only facts not verified before: `save_memo` keeps each fact's latest earlier verdict unless a new one is sent, and a new failing verdict still blocks. | confirmed | the user | 2026-12-11 |
| A memo's LinkedIn capture shows only the person's top card, never the operator's own profile, LinkedIn's top bar or side column (ads with the operator's name); `/images` crops it with Claude in Chrome's `zoom`. | confirmed | the user | 2026-12-11 |
| `/research` fills every active lead field of the campaign (custom ones too, by their instruction) from fetched pages through `set_lead_attributes`; a field it cannot find stays empty, and a filled value is never overwritten. | confirmed | the user | 2026-12-11 |
| Leads live in folders: every lead is in exactly one folder of its campaign (a GetLeads filter, a lead file, or Hand-picked for named people). Folders are flat (never inside another), names need not be unique, one filter per folder per campaign, the filter locks after the first run (Duplicate for a variation), a folder with leads is archived, never deleted. Folder create, sourcing runs and pushes take an idempotency key so nothing is made twice. Pushes to Instantly and Sendr start from a folder and remember its campaigns. | confirmed | the user | 2026-12-12 |
| The web UI has no Push or Seats page: pushing is a modal on a folder's page, and a folder's filter opens in a modal that can be edited until the first run and is read-only after it. Push history stays. | confirmed | the user | 2026-12-12 |
| Email workflow: find the work email with GetLeads, else the personal one (`/research`); before an Instantly push, `/push` holds personal addresses (those people go through Sendr) and bounce-checks the work ones with GetLeads `verify_emails` (wallet cash, after a yes); only `valid` ones are pushed. | confirmed | the user | 2026-12-14 |
| Standard order for a campaign (`/new-campaign`): draft Instantly and Sendr campaigns; one test lead named after the operator with every variable of the copy (`.telltale/test-lead.txt`); set up and lock in the Instantly sequence and Sendr automation; only then Telltale (import the copy, fields, pipeline, push). | confirmed | the user | 2026-12-14 |
| The harness's users are marketing experts who do not know skills or LLMs: Claude picks and follows the right skill from their plain words, asks before acting, offers the next step, and avoids jargon (CLAUDE.md). | confirmed | the user | 2026-12-14 |

## Facts

| Fact | Status | Source | Recorded |
| --- | --- | --- | --- |
| Production is https://telltale-web.vercel.app; pushes to `main` deploy it. | confirmed | Vercel project | 2026-12-09 |
| The defuddle CLI (0.19.13) is installed globally on the operator's machine; `/source` uses it to read pages. | confirmed | `npm install -g defuddle` | 2026-12-10 |
| Instantly and Sendr are both configured on production (replaces "the Instantly API key is not set", 2026-12-10). | confirmed | `connection_status` | 2026-12-14 |
| The example memo in [rules/example-memo.md](rules/example-memo.md) is fictional; Danilo's real memos are still to come. | confirmed | the user | 2026-12-09 |
| Lines marked "(confirm with Danilo)" in the offer briefs are what the campaign data shows, not Danilo's own words. | confirmed | the offer briefs | 2026-12-09 |
