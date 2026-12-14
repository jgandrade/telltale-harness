---
id: graph-spec
type: rule
status: settled
summary: What a note in this vault may contain: folders, note types, frontmatter, ids and links. Enforced.
tags: [vault, schema]
updated: 2026-12-10
---

# Graph spec

Answers: *what may a note in this vault contain, and where does each kind live?*

This repo is an Obsidian vault: open the `telltale` folder in Obsidian. The code folders are hidden from it
(`.obsidian/app.json`). `node scripts/kb.ts check` enforces everything below, and a Claude Code hook checks each note the moment
it is written. A note that breaks this spec is invalid, not almost done.

## Folders

| Path | Holds | Who writes |
| --- | --- | --- |
| [home.md](home.md) | The entry map, generated | `node scripts/kb.ts index` only |
| [AGENTS.md](AGENTS.md) | Routing table: task → skill → the notes to read | the user, or Claude when asked |
| [MEMORY.md](MEMORY.md) | Decisions and durable facts, each with a status and a source | Claude, when the user decides something |
| [pipeline.md](pipeline.md) | How a batch of leads goes from GetLeads to Instantly | the user, or Claude when asked |
| `rules/` | How memos and images are written: one rule per note | the user, or Claude when asked |
| `offers/` | One brief per offer: who reads its memos, what we may say, the ask | the user, or Claude when asked |
| `_templates/` | Obsidian templates for new notes (not validated) | the user |
| `docs/specs/`, `docs/plans/` | Design specs and build plans (not notes) | builders |
| `.claude/` | Skills and agents (hidden from Obsidian) | the user, or Claude when asked |

Pipeline runs never edit the vault. They only read it. The one exception is [MEMORY.md](MEMORY.md), when the user
tells Claude a decision or a durable fact.

## Note types

Every `.md` file in `rules/` and `offers/`, and the root notes `home.md`, `graph-spec.md` and `pipeline.md`, starts
with frontmatter. Required for all: `id`, `type`, `status`, `summary` (one line, at most 120 characters), `tags` (an
inline list) and `updated` (YYYY-MM-DD, or `generated` on a map). `id` equals the file name without `.md` and is
unique in the vault.

| `type` | Lives in | Statuses | Extra keys |
| --- | --- | --- | --- |
| `rule` | `rules/`, root | settled, open | |
| `procedure` | root | settled, open | |
| `offer` | `offers/` | live, draft | `memo_format`: `reader` or `sends`; the id is the Telltale offer id |
| `map` | root | living | |

`open` means the note still waits on something (for example Danilo's real memos); say what in the note.

Frontmatter is plain `key: value` lines, one inline list per key (`[a, b]`). Quote a value that contains `: `
or `#`.

## The body

- The first line after the title is `Answers: *<the question this note answers>*`. One question per note: if a note
  answers two, split it.
- Link with relative markdown links, `[Proposal seat](rules/proposal-seat.md)`. No `[[wikilinks]]`: a literal
  `[[placeholder]]` a memo must contain goes in a code span.
- Every link must point at a file that exists. End a rule with `Related:` links to its neighbours.
- Skills and agents in `.claude/` link to notes the same way, with the path from the repo root as the link text:
  `[rules/memo-voice.md](../../rules/memo-voice.md)`.

## Enforcement

```bash
node scripts/kb.ts check   # every note's frontmatter and links, every link in AGENTS.md, MEMORY.md and .claude/; home.md current
node scripts/kb.ts index   # regenerate home.md
```

Index: [home.md](home.md)
