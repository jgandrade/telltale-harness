# AGENTS.md: Telltale harness

How to run Telltale's memo pipeline for Danilo's Creative Outbound campaigns: lead files in, one researched and
fact-checked memo page (or proposal) per person out, ready leads pushed to Instantly (email) or Sendr (LinkedIn). The app lives at
https://telltale-web.vercel.app; this folder holds only the instructions Claude follows. New machine: [SETUP.md](SETUP.md),
or type `/setup`.

## Commands

| Command | What it does |
| --- | --- |
| `node scripts/lead-file.mjs peek inbox/<file>` | columns, row count and 3 sample rows of a CSV or TSV |
| `node scripts/lead-file.mjs chunk inbox/<file>` | the file's sha256 and its rows in chunks for Telltale `import_leads` |
| `node scripts/image-generate.mjs --prompt-file <path> --out <path.jpg>` | one 3:2 picture from BytePlus Seedream 5.0 flash, no watermark (needs `ARK_API_KEY` in the shell) |
| `node scripts/memo-image.mjs --memo <id> --gift <n> --file <path>` | upload an image file on disk (needs `TELLTALE_MCP_TOKEN` in the shell) |
| `node scripts/kb.ts check` | validate every note and link in the vault |
| `node scripts/kb.ts index` | regenerate `home.md` |
| `node scripts/doctor.mjs` | check the machine for everything the harness needs (SETUP.md) |
| `uv run --with pypdf python scripts/pdf-text.py <file.pdf> [--links]` | a PDF's text and links, page by page |
| `node scripts/page-shot.mjs <url> [out.png] [--mobile]` | full-page screenshot of a memo page (Playwright) |
| `node scripts/run-waves.mjs --offer <id> --folder "<name or id>" --leads <n>` | research and write (no pictures) for many leads, one lead per wave, 3 at a time (no push, no removal; a lead that is skipped or held (no email, no LinkedIn URL, no fact at all) does not end the run). A proposal campaign's leads (and, with `--engine script`, any no-memo group) are driven by `lead-run.mjs` with no orchestrating conversation; the rest (`--pictures`, `--fill`, a memo to revise, a `reader` memo) by a headless Sonnet session per wave. `--group <id>` for one lead group (a no-memo group gets research and `save_lines` only, no proposal or pictures); `--retry` researches the leads marked "No detail" again instead of new ones; `--pictures` makes only the pictures of memos that lack them, one memo per session; `--lead-ids <ids>` finishes exactly those leads (writes a researched one, revises one with a rewrite request), `--note` adds the operator's words |
| `node scripts/lead-run.mjs --offer <id> (--folder <id> \| --group <id> \| --lead <lead id>) --dir <run folder>` | one lead from claim to saved memo (or saved lines), by script: each helper is its own small headless session (`scripts/lib/helper.mjs`), claims are checked against their quotes before they are saved, the fact-checker's fixes are applied by script, and only what no fix covers goes back to a writer once. Ends with one `RESULT` line; `usage.json` in the lead's folder holds every helper's tokens. `run-waves.mjs` calls it |
| `node scripts/run-waves.mjs --offer <id> --group <id> --fill <keys> --leads <n>` | write a line added later for the group's leads that lack it, from saved facts (`list_missing_fields`, `save_variables`; no research) |
| `node scripts/telltale.mjs <tool> --args <file> --out <file>` | call a Telltale tool from files, one-line summary (needs `TELLTALE_MCP_TOKEN`) |
| `node scripts/image-batch.mjs --jobs <file>` | generate and upload a memo's pictures from a jobs file, no AI in the loop |
| `node scripts/usage-audit.mjs --window "name=<from>,<to>"` | token use of the sessions and helpers in a time window |
| `node scripts/research-save.mjs <lead folder> --send` | a proposal lead's research from its helper files (researcher, account-picker, one per target) saved with `save_research`; one line |
| `node scripts/proposal-inputs.mjs <lead folder> objects\|seats\|checks` | the input files for a proposal's object-sourcers, seat-writers and fact-checkers (seats and checks carry the campaign's email copy and booking link) |
| `node scripts/proposal-assemble.mjs <lead folder> [--fix] [--send]` | puts the proposal together, applies the fact-checkers' fixes, merges the verdicts and saves with `save_memo`; names the parts to redo |
| `node scripts/wait-files.mjs <file> [<file> ...]` | waits until a batch of helpers has written all its output files, so the session wakes once per batch (Bash timeout 600000) |

## Rules

- Telltale `push_leads`, `retry_push_batch`, `remove_person` and `start_sourcing_run` (it spends GetLeads credits)
  need `confirm: true` and sit on the ask list: run them only after the user said yes.
- We keep only leads with both an email (work or personal) and a LinkedIn URL. A row with no LinkedIn URL is not
  imported. A lead whose email nobody can find is never researched or written, and is removed (Telltale
  `remove_person`, after the user's yes to the named list).
- Before an Instantly push, `/push` holds personal addresses and bounce-checks the rest with GetLeads
  `verify_emails` (wallet cash: quote it and get a yes first).
- Every lead is in exactly one folder of its campaign (a GetLeads filter, a lead file, or Hand-picked), and in one
  group of that folder: `memo` (a full memo and its link) or `no_memo` (only the written lines: a lines memo, no
  proposal, Doc or pictures). Folders are flat. `create_folder`, `save_groups`, `start_sourcing_run` and
  `push_leads` take an `idempotency_key`: make one per action and send the same key on a retry, so nothing is made,
  spent or pushed twice.
- `save_groups` (the split: Memo only, No memo only, 50/50 or custom percents) is set only after the user chose it.
  Each push names its group, campaign and number (`group_id`, `campaign_id`, `limit`) and attaches the campaign, with
  its copy, to the group.
- Never write secrets into this folder. `TELLTALE_MCP_TOKEN` stays in the shell.
- Lead files stay in `inbox/` (not shared); fixtures use fictional people only.

### Telltale tools for lead groups

| Tool | What it does |
| --- | --- |
| `list_groups`, `save_groups` | a folder's groups (mode, percent, funnel, own fields, attached campaigns); set the split |
| `attach_campaign` | tie a campaign to a group ahead of a push (Instantly: imports its copy) |
| `get_email_template`, `save_email_template`, `import_email_template` | a group's copy of one campaign (`group_id`, `campaign_id`) |
| `list_fields`, `save_field` | fields shared by every group or one group's (`group_id`), `needs_target` for a line that names one person |
| `claim_leads`, `list_unwritten` | take `group_id`; each lead carries its `mode` (and `needs_targets`, `max_targets` in a claim) |
| `save_lines` | a no-memo lead's lines, `true_detail` and fact-checked citations; ready to push at once |
| `list_missing_fields`, `save_variables` | a line added later: the leads that lack it, then only that line saved |
| `preview_push`, `push_leads` | one group to one campaign, with `limit`; `fill` counts leads held for a missing line |
| `save_memo`, `request_rewrite` | on a lines memo, the full proposal (the upgrade) |
| `claim_leads` `upgrade: true` | reopens the research of a lines memo asking for the full proposal (up to 30 seats); `save_targets` then only adds people |

## The vault

The folder is an Obsidian vault. Start at [home.md](home.md). What a note may contain: [graph-spec.md](graph-spec.md).
How a batch moves: [pipeline.md](pipeline.md). What we decided: [MEMORY.md](MEMORY.md). A hook checks each note as it
is written.

Skills: `new-campaign`, `setup`, `source`, `ingest`, `research`, `write`, `images`, `revise`, `run`, `push`, `import-template`,
`proposal-copywriting` (Danilo's v16 craft for every proposal line, learned from
`reference/danilo-v16-proposal.pdf`); agents
`researcher`, `account-picker`, `memo-writer`, `seat-writer`, `object-sourcer`, `fact-checker` (all on Claude Sonnet 5.5;
`memo-writer` at high effort, the rest at medium; `lead-run.mjs` runs each as its own headless session with its notes in the message). Vault skills `obsidian-markdown`, `obsidian-bases`, `json-canvas`, `defuddle`, vendored from
kepano/obsidian-skills (MIT); graph-spec.md overrides them. Rules for memos and images in `rules/`, one per note. There are no per-campaign briefs: the campaign's setup in
Telltale is the source.

### Route first

Open the row that matches the task, then only the notes it names. If you need more than three, the routing is wrong:
say so instead of reading around.

| Task | Skill | Read |
| --- | --- | --- |
| Start a campaign: Instantly and Sendr drafts, test lead, copy locked in, then Telltale | [/new-campaign](.claude/skills/new-campaign/SKILL.md) | the copy document |
| Set up or check this machine, a missing tool or connector | [/setup](.claude/skills/setup/SKILL.md) | [SETUP.md](SETUP.md) |
| Pull leads from GetLeads for a campaign | [/source](.claude/skills/source/SKILL.md) | Telltale `sourcing_filters` |
| Import a lead file | [/ingest](.claude/skills/ingest/SKILL.md) | nothing in the vault |
| Split a folder: memo vs no memo, 50/50, custom | [/source](.claude/skills/source/SKILL.md) or [/ingest](.claude/skills/ingest/SKILL.md) (new folder) | nothing in the vault |
| Research leads | [/research](.claude/skills/research/SKILL.md) | nothing in the vault |
| Write no-memo leads' lines, or a line added later | [/write](.claude/skills/write/SKILL.md) | [memo-voice](rules/memo-voice.md), [email-lines](rules/email-lines.md) |
| Write `reader` memos | [/write](.claude/skills/write/SKILL.md) | [memo-voice](rules/memo-voice.md), [reader-memo](rules/reader-memo.md), [seat](rules/seat.md) |
| Write `sends` proposals | [/write](.claude/skills/write/SKILL.md) | [proposal-voice](rules/proposal-voice.md), [proposal-parts](rules/proposal-parts.md), [proposal-seat](rules/proposal-seat.md), [proposal-campaign](rules/proposal-campaign.md); the craft: [proposal-copywriting](.claude/skills/proposal-copywriting/SKILL.md) |
| Make the pictures | [/images](.claude/skills/images/SKILL.md) | [image-generator](rules/image-generator.md), [gift-images](rules/gift-images.md), then [seat-object-image](rules/seat-object-image.md) or [card-image](rules/card-image.md) |
| Rewrite memos with a note | [/revise](.claude/skills/revise/SKILL.md) | as for writing |
| Push ready leads (a group, a campaign, how many) | [/push](.claude/skills/push/SKILL.md) | nothing in the vault |
| Import an Instantly campaign's copy into a lead group | [/import-template](.claude/skills/import-template/SKILL.md) | nothing in the vault |
| Change a rule or the vault (the user asked) | [obsidian-markdown](.claude/skills/obsidian-markdown/SKILL.md) | [graph-spec](graph-spec.md), the note itself |
| Change `knowledge.base` or draw a canvas | [obsidian-bases](.claude/skills/obsidian-bases/SKILL.md), [json-canvas](.claude/skills/json-canvas/SKILL.md) | [graph-spec](graph-spec.md) |
| Read a web page's text (research, a missing email or website) | [defuddle](.claude/skills/defuddle/SKILL.md) | nothing in the vault |
