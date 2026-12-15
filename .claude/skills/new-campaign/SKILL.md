---
name: new-campaign
description: The standard way to start a campaign - draft Instantly and Sendr campaigns, one test lead with every variable, email and LinkedIn copy locked, then Telltale. Use when the user types /new-campaign, starts a new campaign or ICP, or asks to set up Instantly or Sendr from a copy document.
argument-hint: "[copy document] [Instantly campaign link] [Sendr campaign link] [offer id]"
---

Arguments: `$ARGUMENTS` (optional copy document, Instantly and Sendr campaign links, offer id).

**The order is fixed.** The sender copy is set up and locked in first; only then are the custom variables known, and
only then does Telltale start. Do not add fields, source or write for a new campaign before step 5's yes. Never launch
or activate a campaign: the user does that.

1. **Draft campaigns.** One in Instantly and one in Sendr, with the same name. Use the links given; else list the
   drafts and ask which. Both stay drafts. When the copy compares people who get a memo with people who get only the
   email lines (a "memo vs no memo" copy), each version is its own campaign in each tool (for example "<name> · Memo"
   and "<name> · No memo"), so the tools' own numbers compare them. The no-memo copy has no memo link.
2. **Variables from the copy.** Read the copy document (a PDF: `uv run --with pypdf python scripts/pdf-text.py
   <file> --links`). List every `{{variable}}` in the email and LinkedIn templates, and what each one needs.
3. **One test lead, named after the operator.** Read `.telltale/test-lead.txt` (name, email, LinkedIn URL, location);
   if it does not exist, ask and create it. It is never committed and never imported into Telltale.
   Add the lead to both drafts with a value for **every** variable from step 2, made-up values that read right in the
   copy, and a plainly fake company and memo link.
   - Instantly: `add_leads_to_campaign_or_list_bulk`, the variables as `custom_variables` under the same names, the
     LinkedIn URL as `linkedIn`.
   - Sendr: `add_column` for each variable first (call `get_contact_columns` to see what exists), then
     `add_contacts` with `linkedinProfileUrl`. Sendr renames merge tags (`memo_url` becomes `{{memoUrl}}`): use the
     tag it returns in the copy. The connector cannot edit a contact, so put the LinkedIn URL in at creation.
4. **The sequences**, from the copy document, word for word.
   - **Instantly** (`update_campaign` `sequences`): each step's `delay` is the wait before the next step; follow-ups
     have an empty subject (same thread); versions are variants; `{{RANDOM | a | b}}` works; the signature is
     `{{accountSignature}}`; `stop_on_reply` on.
   - **Sendr** (`add_step`; read `get_guide` playbook `action` first): there are no variants, so versions go in
     `{ RANDOM | a | b }` spintax; a connection note is one version, no spintax, at most 200 characters; InMail (a
     message with a `subject`) only when the request is not accepted, a normal message when it is; set the timezone;
     run `validate_campaign`.
   - Both: no link before a positive reply. Interested and personalized replies are sent by hand, not as steps.
5. **Lock in.** Report both sequences, the variables and anything that differs from the copy. The user previews the
   test lead in Instantly and test-runs Sendr on their own profile. Ask: "Are the copy and variables locked in?" Make
   the changes they want and ask again. Do not go on without a yes.
6. **Telltale.** With the variables locked:
   - [/import-template](../import-template/SKILL.md) adds the copy's fields to the Telltale campaign (a new one if
     needed) and attaches each Instantly campaign, with its copy, to the lead group that will push to it. A new
     campaign has no folder yet, so run it again for each group once `/source` or `/ingest` makes the folder. Field
     keys are exactly the Instantly variable names; lines written per lead are `written` fields, shared by every
     group or only one group's.
   - **The split.** When the folder is made (`/source` or `/ingest` asks), choose who gets a memo: **Memo only**
     (everyone gets a memo; the usual choice), **No memo only** (everyone gets only the email lines), **50/50**, or
     custom percents (for example 70 memo, 30 no memo). Each person is dealt at random on their own. A memo vs no-memo
     copy wants 50/50 unless the user says otherwise.
   - A new campaign needs its brief in `offers/<offer id>.md` before `/write`: write it when the user asks.
   - Sendr needs a column for every field Telltale sends, plus the LinkedIn URL and, for the memo group, `memo_url`:
     `preview_push` with `channel: "sendr"` names what is missing in `unmapped`.
   - Then the pipeline: `/source` or `/ingest`, `/research`, `/write`, `/images`, `/push` ([pipeline](../../../pipeline.md)).

A later change to the copy or a variable goes back to step 4 for that change, then `/import-template` again for each
group that uses that copy; offer `/revise` for memos whose written lines no longer fit.
