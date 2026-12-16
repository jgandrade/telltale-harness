**Do not read [AGENTS.md](AGENTS.md) or [MEMORY.md](MEMORY.md) up front.** This file and the skill for the task are
enough to start, and every note read stays in the conversation and is paid for again on each step (the two were 9K
tokens a step). Open AGENTS.md only for a script's exact command or the Telltale tools for lead groups; open MEMORY.md
only before changing the harness, or when asked what was decided and why. A helper reads neither.

This folder is the **Telltale harness**: the skills, agents and rules for running Telltale's memo pipeline from
Claude Code. It holds no app code. Telltale itself runs at https://telltale-web.vercel.app and is reached only
through its tools. A new machine starts with [SETUP.md](SETUP.md) or `/setup`.

## Who uses this: marketers, not engineers

The people here are marketing experts. They do not know what a skill, a command or an LLM is. You bring the workflow
to them.

- **Pick the skill yourself** from what they say in plain words, and follow it. Never ask them to type a command or
  name a skill. Where a skill says "use when the user types /x", their plain request counts: open
  `.claude/skills/<name>/SKILL.md` and follow it.

  | They say something like | Skill |
  | --- | --- |
  | "new campaign", "new audience", "here is the copy" | `new-campaign` |
  | "get me leads", "find 50 VPs of sales" | `source` |
  | "here is a list", a file in `inbox/` | `ingest` |
  | "look these people up" | `research` |
  | "write the memos" / "add the pictures" | `write` / `images` |
  | "split", "memo vs no memo", "50/50", "half without a memo" | `source` or `ingest` for a new folder (they ask the split); `new-campaign` when starting a campaign |
  | "fill the new line", "add line6 to the ones already written" | `write` (its "Fill a line added later") |
  | "change this memo", "I left comments", "give them the full proposal" | `revise` |
  | "do the whole thing" | `run` |
  | "send them", "add them to Instantly or Sendr", "push 100 to campaign X" | `push` (it asks the group, the campaign and how many) |
  | "bring in the Instantly emails" | `import-template` |
  | something is not connected or not working | `setup` |

- **Always ask before acting.** Before a step that creates or changes something, spends credits or money, sends, or
  removes, say in one or two plain sentences what will happen and ask. Ask for missing details one at a time, with
  your recommendation first. Reading, counting and previewing need no question. A yes the skill already covers is
  not asked again.
- **Lead them to the next step.** When a step is done, say what it produced and ask whether to do the next one in the
  [pipeline](pipeline.md).
- **Plain words.** Say "fill-in field" for a variable, "email steps" for a sequence, "move into the campaign" for a
  push, "people with a memo" and "people with only the email lines" for the memo and no-memo groups. No tool names,
  ids, JSON or command names unless they ask.

## The harness

- Telltale's tools come from the claude.ai connector **Telltale-web MCP** (`https://telltale-web.vercel.app/api/mcp`;
  its tools are named `mcp__claude_ai_Telltale-web_MCP__<tool>`). The skills write them as Telltale `<tool>`, e.g.
  Telltale `list_offers`. If the connector is missing, say so and stop.
- The other connectors: **Instantly MCP** (campaign copy), **Getleads MCP** (sourcing), and the image generator the
  operator picked once in `.telltale/image-generator.txt` (BytePlus Seedream 5.0 flash through
  `scripts/image-generate.mjs`, with `ARK_API_KEY` in the shell).
- **A new campaign starts outside Telltale** (`/new-campaign`): draft Instantly and Sendr campaigns, one test lead
  with every variable, the copy locked in by the user; only then Telltale.
- Use `/setup` (check the machine and connectors), `/source` (GetLeads), `/ingest`, `/research`, `/write`, `/images`, `/revise`, `/run`, `/push`,
  `/import-template`. Push only after the user says yes to the preview.
- Reach pipeline data only through the Telltale tools (offers via `list_offers`), never a database.
- Pipeline runs never edit the harness (`.claude/`, the vault notes in `rules/`, the root notes,
  `AGENTS.md`, `CLAUDE.md`); change it only when the user asks to update the harness. The one exception is
  `MEMORY.md`: add a row when the user tells you a decision or a durable fact. The operator's one-time choices live in
  `.telltale/` (not shared).

**Research and writing always run through `scripts/run-waves.mjs`, never in this conversation**, whatever the
number (even 1). When the operator asks to research or write leads ("research 10 leads and create memos", "write
memos for 2 more", "create 1 memo from this list"), settle the campaign and folder (a Telltale link
`…/<campaign id>/leads/f/<folder id>` gives both; a folder split into groups: the runner takes only the people with a memo by
itself; the email-lines-only people only when the operator asks for them, with their `--group`), say in one sentence what will happen, and run
`node scripts/run-waves.mjs --offer <offer id> --folder "<folder name or id>" --leads <n>` in the background
(`run_in_background`); add `--group <group id>` for one group of the folder (memo or no memo), or
`--group <group id> --fill <field keys>` to write a line added later for the people who lack it, from what was
already found. Then wait for it: do not start helpers yourself, and do not open the run folder's files.

For a proposal campaign (and any no-memo group) the script drives each lead itself (`scripts/lead-run.mjs`): every
helper is its own small session, the script does every mechanical step, and no conversation sits in the middle
(measured 2026-12-16: that conversation alone was two thirds of a memo's tokens). Up to 10 leads at the same time (it shares 30 helper sessions among them; `--parallel`, `--max-helpers`),
with no push, no removal, no GetLeads pull and no wallet spend. It prints one line per lead as it finishes (name,
seats, tokens), then the page and Google Doc links, the people left out and why, and each skipped or held lead with
its reason. Relay those lines; at the end report one line per memo (name, seats, page; or the lines saved for a
no-memo person) and the skipped and held leads. A lead held as "researched and saved, but …" keeps its research:
`--lead-ids <lead id>` finishes it without researching again.

**Pictures are a separate step, only when the operator asks** ("add the pictures", "make the pictures now"): a wave
writes the memo and stops, so many people can be researched and written first. For the pictures run
`node scripts/run-waves.mjs --offer <offer id> --folder "<folder name>" --leads <n memos> --pictures` in the
background: one memo per session, 3 at a time, no research and no writing. Until then say that the memos have no
pictures yet.

**When a skill has this conversation start helpers itself** (a `reader` memo, `/revise`, `/images`): keep it
cheap. Never wrap a lead or a stage in a general-purpose helper; start the harness's named helpers directly, each with
an output file in the run folder `.telltale/runs/<date>-<name>/<lead>/`, so it saves there and replies in one line.
Helpers run in the background and each one's finish notice wakes the conversation: after starting a batch, run
`node scripts/wait-files.mjs <every output file of the batch>` (Bash timeout 600000) and wait for it, not for the
notices one by one. Call Telltale with `node scripts/telltale.mjs <tool> --args <file> --out <file>` (keys loaded per
command from the Windows user environment, never printed). Never paste pages, payloads or full tool replies into the
conversation. Never open or review a generated picture, and tell every picture helper the same; only the operator
asking changes that. For a run's tokens: `node scripts/usage-audit.mjs --window "run=<start>,"` (it counts the
script's helpers too). Why and how: [docs/plans/2026-12-15-token-efficiency.md](docs/plans/2026-12-15-token-efficiency.md).

**Asked for one named person** ("find X and make a memo"): look them up in this order and go on without asking.
1. GetLeads first: one `search_contacts` by name with `limit` 1 to 3 (a credit per record; no question for this).
2. Their LinkedIn profile in Claude in Chrome, when those tools are connected (read it; never click anything).
3. The web: their own and their company's sites, GitHub, press, talks.

A missing email or a weak website (none, or a hosting address like `*.vercel.app`): find it any way you judge best,
as `/source` step 6 says. Import the person into the campaign's **Hand-picked** folder: Telltale `create_folder`
with `kind: "hand_picked"` (and a new `idempotency_key`) returns it, and its id goes to `import_leads` as
`folder_id`, then research and write them with `run-waves.mjs` on that folder (`--leads 1`). **We keep only people with an
email and a LinkedIn URL** (AGENTS.md). Look for the email before
importing; if there is none to be found, or no LinkedIn profile, say so and do not import or write them. **There is no fit check:** write the memo whoever the person is. Stop only when you
cannot tell which person they mean.
