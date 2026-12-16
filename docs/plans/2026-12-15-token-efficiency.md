# Plan: token-efficient pipeline runs

Date: 2026-12-15. Status: testing on 1 lead.

## Why

The 2026-12-15 batch (12 leads, 10 proposals) used up the Max subscription. The audit of its 190 helpers found:

| Who | Helpers | Model | Tokens read |
| --- | --- | --- | --- |
| Research wrappers, one per lead | 12 | Opus | 45M |
| Writing wrappers, one per lead | 10 | Opus | 46M |
| Picture helpers | 7 | Opus | 28M |
| Main conversation | 1 | Opus | 38M |
| Harness agents (writers, seat writers, checkers, sourcers) | ~160 | Sonnet | 18M |

A helper re-reads its whole conversation on every step, so its cost is **conversation size × steps**. The waste came
from long conversations (pages, tool replies and progress reports kept in context), many steps (loops, retries), the
wrong model, and lessons that were never written down, so every helper found them again by failing.

## The design: small steps, written state, scripts for loops

1. **A run folder per batch**: `.telltale/runs/<date>-<name>/`. `run.json` holds each lead's stage, ids and problems;
   every step writes its output to a file there (`<lead>/lead-facts.json`, `targets.json`, `plan.json`, …). The
   orchestrator holds only the run file and one-line replies, never pages, payloads or full tool replies.
2. **One job per helper, output to a file.** Each helper gets a short brief (what to read, where to write) and answers
   in one line. No per-lead wrapper helpers. Each helper writes only its own files, so parallel helpers never clash.
3. **Scripts for mechanical work.**
   - `scripts/telltale.mjs`: calls any Telltale tool with the token, reads its arguments from a file and writes the
     reply to a file; prints a one-line summary. Saving facts, targets and memos never passes through a conversation.
   - `scripts/image-batch.mjs`: generates and uploads a list of pictures (prompt files → Seedream → upload), several
     at a time, one line per picture. The AI writes the prompts and checks the cards; the loop is free.
4. **Lessons notes**, short and kept up to date after each batch: `rules/lessons-writing.md` (lines the fact-checker
   rejects and what to write instead) and the card rule's line-split prompt in `rules/card-image.md`.
5. **Cheap checks first.** An identity gate (sales buyer, current company on a public page, email, LinkedIn; company size is left to the folder filter) on a small model
   before any research. A lead that fails is reported, not researched.
6. **Targets that survive.** Every relevant person, up to 30 seats per lead (the user's call, 2026-12-15): the picker chooses people who come
   with a quotable fact at every account that fits, with no cap per account (updated 2026-12-15), instead of many names researched and dropped; GetLeads is uncapped.
7. **The right model, set explicitly**: gate on Haiku; research, picking, sourcing, seats, checks on Sonnet (medium);
   plan on Sonnet (high). Never inherit the session's model.
8. **Trim what every helper loads** (later, after the test): MEMORY.md out of the always-loaded notes; the writer's
   brief and the copywriting skill cut to rules and one example.
9. **One session per stage** (research, write, pictures), resuming from the run file.
10. **Measure every batch**: `scripts/usage-audit.mjs` reports tokens per helper and per lead.

## Test (1 lead)

Run one lead of the New York IT sales leaders folder through gate → research → write → pictures with this design,
then compare tokens per lead with the 2026-12-15 batch (about 11M read per lead on Opus, plus Sonnet agents).

Success: the proposal saves with pictures, passes the fact check in at most one redo, and costs a small fraction of
the old run per lead.

## After the test

If it works: update `/research`, `/write`, `/images` and `pipeline.md` to this design, trim the always-loaded notes,
add a MEMORY.md decision, and re-measure on a batch of 5.

## 2026-12-16: the orchestrating conversation removed

The audit of the 2026-12-15 waves (one lead per headless session, helpers as subagents) found the session itself was
the cost: 70 to 86 steps, each re-reading 90K to 259K tokens (43K of system prompt and tool lists, 47K of AGENTS.md,
MEMORY.md and two skills, then every helper's brief, launch reply and finish notice): 11M to 16M of a lead's 19M to
25M tokens. The 75 helpers together were 7M to 9M.

| | 2026-12-15 (conversation-driven wave) | 2026-12-16 (`lead-run.mjs`) |
| --- | --- | --- |
| Tokens read per proposal | 19M to 25M | 2.15M (24 seats), 2.6M (18 seats) |
| Of which the orchestrator | 11M to 16M | 0 |
| Writers and checkers | 3.8M | 0.4M to 0.5M |
| Time per lead | 31 to 37 minutes | 13 to 14 minutes |
| Proposals lost after a failed redo | 3 of 6 | 0 of 3 (two were held by bugs in the new script, since fixed) |

What changed: each helper is its own headless session started by the script (`scripts/lib/helper.mjs`: `--safe-mode`,
the agent file as system prompt, the notes and input in the message, the answer as the reply: about 700 tokens to
start, one step for a writer or checker); claims are narrowed to their quotes before saving; the fact-checker's
fixes are applied by script. What is left: the account-picker is about half of a lead (0.9M to 1.5M, 49 to 84
steps); helpers are now told to make their tool calls together, not yet measured.
