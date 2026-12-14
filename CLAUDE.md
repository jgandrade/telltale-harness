@AGENTS.md
@MEMORY.md

This folder is the **Telltale harness**: the skills, agents and rules for running Telltale's memo pipeline from
Claude Code. It holds no app code. Telltale itself runs at https://telltale-web.vercel.app and is reached only
through its tools. A new machine starts with [SETUP.md](SETUP.md) or `/setup`.

- Telltale's tools come from the claude.ai connector **Telltale-web MCP** (`https://telltale-web.vercel.app/api/mcp`;
  its tools are named `mcp__claude_ai_Telltale-web_MCP__<tool>`). The skills write them as Telltale `<tool>`, e.g.
  Telltale `list_offers`. If the connector is missing, say so and stop.
- The other connectors: **Instantly MCP** (campaign copy), **Getleads MCP** (sourcing), and the image generator the
  operator picked once in `.telltale/image-generator.txt`.
- Use `/setup` (check the machine and connectors), `/source` (GetLeads), `/ingest`, `/research`, `/write`, `/images`, `/revise`, `/run`, `/push`,
  `/import-template`. Push only after the user says yes to the preview.
- Reach pipeline data only through the Telltale tools (offers via `list_offers`), never a database.
- Pipeline runs never edit the harness (`.claude/`, the vault notes in `rules/` and `offers/`, the root notes,
  `AGENTS.md`, `CLAUDE.md`); change it only when the user asks to update the harness. The one exception is
  `MEMORY.md`: add a row when the user tells you a decision or a durable fact. The operator's one-time choices live in
  `.telltale/` (not shared).

**Asked for one named person** ("find X and make a memo"): look them up in this order and go on without asking.
1. GetLeads first: one `search_contacts` by name with `limit` 1 to 3 (a credit per record; no question for this).
2. Their LinkedIn profile in Claude in Chrome, when those tools are connected (read it; never click anything).
3. The web: their own and their company's sites, GitHub, press, talks.

A missing email or a weak website (none, or a hosting address like `*.vercel.app`): find it any way you judge best,
as `/source` step 6 says. Import the person into the campaign's **Hand-picked** folder: Telltale `create_folder`
with `kind: "hand_picked"` (and a new `idempotency_key`) returns it, and its id goes to `import_leads` as
`folder_id`. **No email is not a stop.** Import the person with their LinkedIn URL instead
(`column_map.linkedin_url`); they are researched and written like anyone, and only pushing waits until
`set_lead_email` gives them one. **A poor fit is not a stop either:** when the operator names the person, write the
memo and report the writer's `fit`. Stop only when you cannot tell which person they mean.
