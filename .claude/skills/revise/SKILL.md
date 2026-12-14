---
name: revise
description: Apply rewrite notes, Google Doc comments and newly required fields to Telltale memos. Use when the user types /revise.
argument-hint: "[offer id]"
disable-model-invocation: true
---

Arguments: `$ARGUMENTS` (optional offer id).

Offer: use the offer id from the arguments if one was given. Otherwise call Telltale `list_offers`; if it
returns one offer, use its id, and if it returns several, show them and ask which one. Reach Telltale's data only
through the Telltale tools (and `scripts/lead-file.mjs` to read lead files). Never query a database
or look for ids anywhere else. If a tool is missing or fails, stop and report it.

1. Call Telltale `list_feedback` with the offer id. It returns `rewrites` (with the admin's `note`),
   `comments` (open Doc comments: `comment_id`, `author`, `text`, `quoted`) and `missing` (ready memos without a
   required written field, with `fields`). Group everything by `memo_id`. If all three are empty, say so and stop.
2. Call Telltale `list_fields` once for the written fields' instructions. Each lead folder has its own email
   template: once you have a memo's lead (`get_memo` returns `lead.folder_id`), call `get_email_template` with that
   `folder_id` (once per folder) for the `slots`, and give each writer the fields and its lead's folder's slots.
3. For each memo, call Telltale `get_memo` with its `memo_id`. It returns the current version, the prospect,
   every fact with its id, and the fields. Then start a `memo-writer` agent (up to 5 in parallel) with: the offer
   id, the prospect, the current version, the note and comments to apply, the fields to fill, and the facts with ids.
   - Only missing fields: tell it to keep everything else word for word and add only those `variables`.
   - A missing `seat` (a memo written before seat pages): tell it to write only the seat and keep everything else
     word for word; then run `object-sourcer` on it as `/write` step 4 does.
   - A missing `sends` (a `sends` memo without its proposal, for example an old 5-send version): give it the memo's
     `targets` from `get_memo` and today's date, and tell it to write the whole proposal, keeping the buyer's
     headline, body and variables word for word unless they no longer fit. Then source and check it as `/write`
     does for a proposal. If `targets` is empty, the lead was researched before targets existed: report it, since it
     needs research again.
   - Notes or comments: tell it to rewrite what they ask and keep what they do not mention. On a `sends` memo a
     note may name one seat or one part (from `/images`, for example "Seat 4 (…): no LinkedIn profile … change only
     this seat's how_sure"); keep every other seat and part word for word, in the same order, so their images stay.
   - A note that asks for a full rewrite (for example "rewrite to the current harness"): write the memo again from
     the facts, as `/write` would, keeping nothing.
   - A `sends` memo whose current version an admin edited in the web UI or made from the template (Memos → Edit sections;
     its `note` is "Edited in Telltale" or "Made from template in Telltale", or it has a `page` but no `sends`): a rewrite starts from the writer's parts, so it would
     drop those edits. Do not write it; report it, and go on only if the operator says to write over the edits.
4. When the seat's object is new or changed, run `object-sourcer` as `/write` step 4 does. Then run `fact-checker` on
   every new draft, the same as `/write` steps 5 and 6 (with the prospect, the written fields and the offer id).
   On a proposal, source only the seats whose object changed, and check the frame plus the seats that changed.
   **Facts already verified keep their verdict:** `save_memo` carries every verdict from the memo's earlier versions,
   so tell the fact-checker which cited facts are already verified (the current version's `checker_report`): it
   fetches sources only for the new ones and still reads every changed sentence. Send verdicts for new facts only.
5. Call Telltale `save_memo` with the new draft, the `checker_report` and a `note` that says what changed
   (for example "softer opener per note; added line6"). The memo becomes ready again and leaves the held list.
6. For memos with Doc comments, call Telltale `resolve_feedback` with `{ "memo_id", "comment_ids" }` after the
   save. It replies "Fixed in vN." and resolves them.
7. A new version keeps the image of every gift idea whose title and text did not change, and the object mockup while
   the object's name and plate did not change. On a proposal, seat n's mockup stays while its object's name and plate
   do not change, and its LinkedIn capture while seat n is the same target; Part B examples while their captions do
   not change. If any changed, follow `.claude/skills/images/SKILL.md` for these
   memos to make the missing images.
8. Report one line per memo: the name, the new version and what changed.
