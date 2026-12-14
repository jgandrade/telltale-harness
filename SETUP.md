# Setting up the Telltale harness

Everything a new machine needs to run Telltale from Claude Code. An LLM can follow this file: open the folder in
Claude Code and type `/setup`, and Claude walks through it, checks each step and tells you what is left.

Telltale itself is not installed here. It runs at **https://telltale-web.vercel.app** (web UI and MCP server), and
this folder holds only the instructions, agents and scripts Claude uses to drive it.

## What you need

| What | Why | Required? |
| --- | --- | --- |
| A claude.ai account with Claude Code | runs the pipeline | yes |
| Telltale web login | the web UI (folders, memos, pushes) | yes, ask John |
| Claude Code connectors (claude.ai) | Telltale, GetLeads, Instantly, Google Docs | Telltale yes, the rest per task |
| Claude in Chrome (browser extension) | reading LinkedIn profiles, LinkedIn captures, pages that block fetches | yes for named people and `/images` captures |
| Node.js 22.18+ (24 LTS recommended) | `scripts/*.mjs` and `scripts/kb.ts` | yes |
| Git (and GitHub CLI `gh`, optional) | pulling harness updates | yes |
| defuddle CLI | reading web pages as clean text in research | yes |
| Python 3.12+ and uv | reading PDFs (`scripts/pdf-text.py`) | yes for PDFs |
| Playwright + Chromium | full-page screenshots of memo pages (`scripts/page-shot.mjs`) | optional |
| Obsidian | reading the rules and briefs as a vault | optional |
| `TELLTALE_MCP_TOKEN` in your shell | uploading image files from disk | optional |

## 1. Claude Code

1. Install Claude Code (https://claude.com/claude-code): `npm install -g @anthropic-ai/claude-code`, or the desktop
   app or VS Code extension.
2. Sign in with the claude.ai account that will own the connectors (`claude`, then follow the login).
3. Clone this folder and open it: `git clone https://github.com/jgandrade/telltale-harness.git`, `cd telltale-harness`,
   `claude`.

The folder's `.claude/settings.json` sets the model (Claude Sonnet 5.5, medium effort), allows the read-only Telltale
tools, and puts every action that spends money or sends something on the ask list (`push_leads`,
`retry_push_batch`, `remove_person`, `start_sourcing_run`, `create_memo_from_template`, GetLeads `verify_emails`). Do
not loosen it.

## 2. Connectors (claude.ai → Settings → Connectors)

Add each one with the same claude.ai account, then start a new Claude Code session and type `/mcp` to see them
connected. Claude Code picks up claude.ai connectors by itself; there is no `.mcp.json` in this folder.

| Connector | URL or where to find it | Used by |
| --- | --- | --- |
| **Telltale-web MCP** (custom connector) | `https://telltale-web.vercel.app/api/mcp` | everything; tools named `mcp__claude_ai_Telltale-web_MCP__<tool>` |
| **Getleads MCP** | the connector directory (GetLeads) | `/source`, `/research` (missing emails), named people |
| **Instantly MCP** | the connector directory (Instantly) | `/import-template`; pushes go through Telltale |
| **Google Docs** | the connector directory | optional: reading a memo's Google Doc |

Check: in Claude Code, ask "run Telltale connection_status". It answers whether Instantly, Google Docs and image
storage are configured on the server.

## 3. Claude in Chrome

1. Install the Claude in Chrome extension from the Chrome Web Store and sign in with the same claude.ai account.
2. In Claude Code, `/mcp` shows `claude-in-chrome` once Chrome is open with the extension on.
3. Log in to LinkedIn in that Chrome profile. Claude only **reads** LinkedIn (never clicks Connect, Message or
   Follow), and crops captures to the person's top card.

## 4. Tools on the machine

```bash
node -v                      # v22.18 or later (type stripping runs scripts/kb.ts directly)
npm install -g defuddle      # web pages as clean markdown
uv --version                 # https://docs.astral.sh/uv/ ; uv installs Python for you if needed
uv run --with pypdf python scripts/pdf-text.py reference/danilo-v16-proposal.pdf | head   # PDFs work
npm install                  # optional: Playwright for page-shot.mjs
npx playwright install chromium
node scripts/doctor.mjs      # checks all of the above and says what is missing
```

On Windows, Claude Code runs commands in Git Bash: install Git for Windows. Use forward slashes in paths.

## 5. One-time choices

- **Image generator**: `.telltale/image-generator.txt`, one line, `BytePlus, Seedream 5.0 flash`. `/images` asks once if
  the file is missing. `.telltale/` is never committed.
- **Image key**: pictures are made with BytePlus Seedream 5.0 flash (`scripts/image-generate.mjs`). Put
  `ARK_API_KEY` in your shell profile (ask John; never in this folder). If John uses an endpoint id, add
  `ARK_MODEL=ep-...` too.
- **Upload token** (optional): to upload image files from disk, put `TELLTALE_MCP_TOKEN` in your shell profile
  (ask John). Never write it into this folder. Images with a public https link need no token (Telltale
  `set_memo_image`).

## 6. Check it works

1. `node scripts/doctor.mjs`: every required line OK.
2. `node scripts/kb.ts check`: `0 error(s)`.
3. In Claude Code: "list the Telltale campaigns" (Telltale `list_offers`) answers with the campaigns.
4. `/setup` again: Claude confirms each connector with one read-only call.

## Updating

`git pull` gets the latest rules, agents and skills. The harness is generated from the Telltale app repo's operator
files; change rules there or ask Claude here ("update the harness"), then commit.

## Where things are

- `.claude/skills/`: the commands (`/setup`, `/source`, `/ingest`, `/research`, `/write`, `/images`, `/revise`,
  `/run`, `/push`, `/import-template`) and `proposal-copywriting`, the craft every proposal line follows.
- `.claude/agents/`: researcher, account-picker, memo-writer, seat-writer, object-sourcer, fact-checker.
- `rules/`, `offers/`: the vault notes (one rule per note; one brief per campaign). Start at `home.md`.
- `reference/danilo-v16-proposal.pdf`: Danilo's v16 proposal, the model every proposal follows.
- `MEMORY.md`: what was decided, with status and source.
- `inbox/`: lead files and pictures to upload (never committed).
