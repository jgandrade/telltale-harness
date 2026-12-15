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
2. Call Telltale `list_fields` once for the written fields' instructions (a field's scope is every group, or one
   group: a lead writes only the shared ones and its own group's). Each campaign a group pushes to keeps its own copy:
   once you have a memo's lead (`get_memo`; `list_leads` gives its `group`), call `get_email_template` with the
   `group_id` and each campaign attached to the group (`list_groups`), once per group and campaign, for the `slots`,
   and give each writer the fields and the slots of every copy of its lead's group.
3. For each memo, call Telltale `get_memo` with its `memo_id`. It returns the current version, the prospect,
   every fact with its id, and the fields. A memo with only lines (kind `lines`, no `page_url`) is a no-memo lead:
   follow "No-memo leads" below. Then start a `memo-writer` agent (up to 5 in parallel) with: the offer
   id, the prospect, the current version, the note and comments to apply, the fields to fill, and the facts with ids.
   - Only missing fields: do not rewrite the memo. Fill them as the write skill's "Fill a line added later" says
     (`list_missing_fields`, then `save_variables`): the page, the Doc and the pictures stay as they are.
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
   gives verdicts only for the new ones (from their saved quotes; no web page is opened) and still reads every changed sentence. Send verdicts for new facts only.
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

## No-memo leads: their lines, or the full proposal

A no-memo lead's memo holds only its email lines (kind `lines`): no page, no Doc, no pictures.

- **A note about the lines** ("softer opener"): `memo-writer` in mode `lines` on that lead (its facts, the note, its
  current lines, the fields and slots), `fact-checker` told `check: lines` (only new facts need a check), then Telltale
  `save_lines` again with a `note` saying what changed. It saves the next version.
- **The full proposal** (`list_feedback` shows a rewrite with kind `lines` and the note "Write the full proposal",
  left by the web UI's button, or the operator asks in words): the lead becomes a memo lead with its own page and
  Doc. If the operator asked in this conversation, first say in one sentence that it looks up the people at the
  lead's accounts and writes the whole memo with its page, Doc and pictures, and ask. If they want it later instead,
  mark it with Telltale `request_rewrite` and the note "Write the full proposal" (the lead is held from pushing until
  it is written). Then, one lead at a time:
  1. **Reopen its research.** Call Telltale `claim_leads` with `{ "offer_id", "upgrade": true, "lead_ids": [<lead>] }`.
     It comes back with `upgrading: true`, `max_targets` 30, the people already saved for it (`targets`, often one
     or none) and its known facts. A normal claim never picks such a lead.
  2. **On a proposal campaign, find its seats** as `/research` does for a memo lead ("Offers whose memo is a
     proposal": `account-picker` with the GetLeads budget, then `researcher` on each new person), told who is already
     saved so it does not pick them again, and up to 30 in all with those. Save the new people with Telltale
     `save_targets` (numbered 1 to n; they are added after the saved ones, and the saved ones and their facts are
     kept, since the lines already sent may rest on them), then the lead's facts with `save_facts` (sending its
     known facts again is fine when nothing new was found). The lead is researched again.
     A campaign whose memo is about the reader needs no seats and no new research: skip steps 1 and 2.
  3. **Write it** as `/write` does for a memo lead (on a proposal campaign the plan, the objects, the seats and the
     checks), from `get_memo`'s facts and `targets`, and save with Telltale `save_memo` and the note "Full proposal".
     The memo becomes a proposal, its page and Doc are made, and the request is cleared. Then its pictures (`/images`).
  If no one at its accounts can be found, call Telltale `mark_no_detail` with what was searched: for this lead it
  only gives the lead back as it was (its lines stay, the request stays open). Report "no people at its accounts
  yet: a full proposal needs them".
- A no-memo lead already pushed keeps what was sent; a new version changes only Telltale.
