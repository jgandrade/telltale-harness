---
id: pipeline
type: procedure
status: settled
summary: How a batch of leads goes from GetLeads or a lead file to researched memos and an Instantly push.
tags: [procedure, pipeline]
updated: 2026-12-14
---

# The pipeline

Answers: *how does a batch of leads go from "found" to "pushed", and which skill does each step?*

A new campaign first goes through [/new-campaign](.claude/skills/new-campaign/SKILL.md): Instantly and Sendr drafts,
one test lead, the copy and variables locked in, then `/import-template` (once per lead folder: each has its own
email template). Then:

```
0. SOURCE    /source   a Telltale filter → its folder (create_folder) → start_sourcing_run → GetLeads export,
                       deduped by the ledger
             /ingest   or a lead file the operator dropped in inbox/ (it makes its own folder)
1. IMPORT    the run imports into its folder; import_leads for a lead file → Telltale leads (status new)
2. RESEARCH  /research researcher agents → facts with sources (status researched, or no_detail)
             sends offers: account-picker + researchers → targets with their own facts
3. WRITE     /write    memo-writer → object-sourcer → fact-checker → save_memo (status ready)
             sends offers: memo-writer plans the hooks → object-sourcer → seat-writers expand the seats
4. IMAGES    /images   gift ideas, seat objects, handwritten cards → set_memo_image
5. REVISE    /revise   memos the operator asked to rewrite, with their note
6. PUSH      /push     preview_push → Instantly: hold personal addresses, bounce-check the work ones (GetLeads)
                       → the operator says yes → push_leads (Instantly or Sendr), one folder or all
```

Every lead is in exactly one folder, the one it came in through (a filter, a file, or Hand-picked for named
people). `/research`, `/write`, `/images`, `/run` and `/push` take an optional folder name.

`/run [n]` does steps 2 to 5 in one go; `/source` does 0 to 4 for one sourcing run with one question.

## What each step reads

| Step | Skill | Notes |
| --- | --- | --- |
| Source | [/source](.claude/skills/source/SKILL.md) | the offer's brief in `offers/`, Telltale `sourcing_filters` and `count_leads` |
| Ingest | [/ingest](.claude/skills/ingest/SKILL.md) | nothing in the vault |
| Research | [/research](.claude/skills/research/SKILL.md) | the offer's brief ("Who reads the memo") |
| Write | [/write](.claude/skills/write/SKILL.md) | the offer's brief, [Memo voice](rules/memo-voice.md), and [Reader memo](rules/reader-memo.md) + [The seat](rules/seat.md), or [Proposal voice](rules/proposal-voice.md) + [Proposal parts](rules/proposal-parts.md) + [Proposal seat](rules/proposal-seat.md) |
| Images | [/images](.claude/skills/images/SKILL.md) | [Image generator](rules/image-generator.md), [Gift images](rules/gift-images.md), [Seat object image](rules/seat-object-image.md), [Card image](rules/card-image.md) |
| Revise | [/revise](.claude/skills/revise/SKILL.md) | as Write |
| Push | [/push](.claude/skills/push/SKILL.md) | nothing in the vault |

## Stop conditions

- A Telltale tool is missing or fails: say which and stop.
- The offer has no brief in `offers/`.
- Pushing without the operator's yes to the preview: never.

A lead needs both an email and a LinkedIn URL: with no email to be found it is not researched or written, and is
removed after the operator's yes. A poor fit is not a stop (see [CLAUDE.md](CLAUDE.md)).

Index: [home.md](home.md)
