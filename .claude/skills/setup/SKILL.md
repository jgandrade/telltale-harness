---
name: setup
description: Set up or check this machine for the Telltale harness - tools, claude.ai connectors (Telltale-web MCP, GetLeads, Instantly, Google Docs), the BytePlus image key, Claude in Chrome, Python for PDFs, Playwright, the one-time choices. Use on a new machine, when a tool or connector is missing, or when the user asks "is everything set up?".
---

# /setup

Walk the user through [SETUP.md](../../../SETUP.md) and check each step yourself. Report a short table at the end:
what is ready, what is missing, and the one thing they should do next.

## Rules

- Check before you change. Install nothing and change no setting without saying what and getting a yes.
- Connectors are added by the user in claude.ai (Settings → Connectors); you cannot add them. Say exactly which
  connector, with its URL, and that a new Claude Code session picks it up.
- Never ask for, print or store a password, API key or token. `TELLTALE_MCP_TOKEN` stays in the user's shell
  profile; never write it into this folder.
- Every check below is read-only. Never run a tool that spends credits, sends, pushes or imports here.

## Steps

1. **The machine.** Run `node scripts/doctor.mjs`. For each `FIX` line, give its fix. Offer to run the install
   commands that need no account (`npm install -g defuddle`, `npm install`, `npx playwright install chromium`,
   `uv python install 3.12`) and run them after a yes.
2. **Telltale.** Call Telltale `connection_status` (`mcp__claude_ai_Telltale-web_MCP__connection_status`). If the tool
   does not exist, the connector is missing: tell the user to add the custom connector
   `https://telltale-web.vercel.app/api/mcp` in claude.ai and start a new session, then stop. Otherwise report what
   it says about Instantly, Google Docs and image storage. Then Telltale `list_offers`: name the campaigns.
3. **The other connectors.** Look each one up with ToolSearch, then make one read-only call:
   - GetLeads: `mcp__claude_ai_Getleads_MCP__get_fair_use` (daily and monthly budget left).
   - Instantly: `mcp__claude_ai_Instantly_MCP__list_campaigns` with a small limit (count only).
   - Pictures (BytePlus Seedream 5.0 flash): no connector; `node scripts/doctor.mjs` shows whether `ARK_API_KEY` is
     set in the shell. If not, ask John for it and put it in the shell profile, never in this folder.
   - Higgsfield (only if `.telltale/image-generator.txt` names it): `mcp__claude_ai_Higgsfield__balance` (credits).
   - Google Docs: present or not (optional; nothing to call).
   A connector with no tools: say it is missing and what it is for (SETUP.md §2).
4. **Claude in Chrome.** Load `mcp__claude-in-chrome__tabs_context_mcp` with ToolSearch and call it. No tools, or no
   browser: the extension is not installed or Chrome is closed (SETUP.md §3). Do not open LinkedIn or click anything.
5. **Python and PDFs.** Run `uv run --with pypdf python scripts/pdf-text.py reference/danilo-v16-proposal.pdf` and
   check that page 1 has text.
6. **One-time choices.** If `.telltale/image-generator.txt` is missing, ask which generator to use (BytePlus,
   Seedream 5.0 flash is the suggestion; see [rules/image-generator.md](../../../rules/image-generator.md)) and write it.
7. **The vault.** Run `node scripts/kb.ts check`; it should say `0 error(s)`.
8. **Report.** One table: item, status (ready / missing / optional), next step. End with the first command to try:
   "find <a named person> and make a memo", or `/source <who> <rows>`.
