# Telltale harness

Everything Claude Code needs to run Telltale's memo pipeline on your own machine: the commands, the agents, the
rules for memos, proposals and pictures, and the campaign briefs. There is no app code here: Telltale runs at
**https://telltale-web.vercel.app** (web UI and MCP server), and Claude reaches it through claude.ai connectors.

**New machine?** Read [SETUP.md](SETUP.md), or open this folder in Claude Code and type `/setup`: Claude checks your
tools and connectors and tells you what is missing. `node scripts/doctor.mjs` checks the machine on its own.

## What it does

Lead files or a GetLeads search in; one researched, fact-checked memo or proposal per person out (a web page and a
Google Doc in Danilo's voice, with pictures of each gift); ready leads pushed to Instantly (email) or Sendr
(LinkedIn) only after you say yes.

## Use it

- **One person:** "find Rob Glenn at Tekion and make a memo". Claude looks them up (GetLeads, LinkedIn in Chrome, the
  web), imports them, researches, writes and makes the pictures.
- `/source VPs of sales at US fintechs 20`: builds a GetLeads filter in Telltale, exports 20 new people after one yes
  (never anyone exported before), then runs them through research, writing and images.
- Drop a CSV in `inbox/` and type `/ingest`.
- `/research`, `/write`, `/images`, `/revise`, or `/run` for all of them.
- `/push`: shows what would go to Instantly or Sendr and pushes only after you say yes.
- `/import-template`: copies an Instantly campaign's email copy into a Telltale lead folder (each folder has its own).
- Ask anything: "how many memos are ready?", "show me Louis's proposal", "why was this lead held from pushing?".

Proposals follow Danilo's v16 (`reference/danilo-v16-proposal.pdf`) through the `proposal-copywriting` skill. Every
picture is made with BytePlus Seedream 5.0 flash ($0.018 each, no watermark) and checked before upload; handwritten cards are
checked word by word.

## How it is set up

| Part | Where |
| --- | --- |
| Commands | `.claude/skills/` (`/setup`, `/source`, `/ingest`, `/research`, `/write`, `/images`, `/revise`, `/run`, `/push`, `/import-template`) |
| Agents | `.claude/agents/` (researcher, account-picker, memo-writer, seat-writer, object-sourcer, fact-checker), all on Claude Sonnet 5.5 |
| Permissions and hooks | `.claude/settings.json`: anything that spends credits, sends or deletes asks first |
| Rules and briefs | `rules/`, `offers/`, an Obsidian vault; start at `home.md` |
| Decisions | `MEMORY.md` |
| Scripts | `scripts/` (doctor, kb check, lead files, image upload, PDF text, page shots) |

## Changing the rules

The rules and campaign briefs in `rules/` and `offers/` are notes. Ask Claude to change one ("make the memo voice
shorter"), or edit it yourself, then run `node scripts/kb.ts check`. `home.md` is generated: run
`node scripts/kb.ts index` after adding a note.
