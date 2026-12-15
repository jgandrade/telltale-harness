---
name: run
description: Run the Telltale pipeline end to end, ingest then research then write then images. Use when the user types /run.
argument-hint: "[how many leads, default 10, max 25] [folder name] [group: memo or no memo] [offer id]"
disable-model-invocation: true
---

Arguments: `$ARGUMENTS` (count, default 10, max 25; optional folder name; optional group; optional offer id). Pick the
offer once, as below, and pass it to every step.

Offer: use the offer id from the arguments if one was given. Otherwise call Telltale `list_offers`; if it
returns one offer, use its id, and if it returns several, show them and ask which one. Reach Telltale's data only
through the Telltale tools (and `scripts/lead-file.mjs` to read lead files). Never query a database
or look for ids anywhere else. If a tool is missing or fails, stop and report it.

Folder (optional): if the arguments name a folder, call Telltale `list_folders` with the offer and match it by
name. Names need not be unique: if several match, show them (kind, filter or file, date made) and ask which one.
Pass its id as `folder_id` to every tool below that takes one, so only that folder's leads are used.

Group (optional): if the operator names one ("only the no-memo ones"), find it with Telltale `list_groups` and pass
it to every step as the group. Without one, each lead goes the way its group says: a memo lead gets research, the
full memo and pictures; a no-memo lead gets research and its email lines only.

1. If `inbox/` has lead files, follow `.claude/skills/ingest/SKILL.md` (it asks before importing, and asks the split).
2. Follow `.claude/skills/research/SKILL.md` with the count (and the folder and group).
3. Follow `.claude/skills/write/SKILL.md` with the count (and the folder and group).
4. Images: `/write` step 8 already made the pictures of every memo it saved; do not run `/images` again. Carry
   its images-added count and anything it could not make into the report. No-memo leads have no pictures.
5. Report the totals per group (memo, no memo): imported, researched, no detail, memos saved, lines saved, skipped,
   images added, and the seats' total cost from Telltale `list_seats`. Then say that ready leads can be pushed
   with `/push` or from a folder's Push button in the web UI.

Stop at the first step that fails and report it. `/run` never pushes; pushing is `/push`, after the user's yes.
