---
name: import-template
description: Bring an Instantly campaign's email copy into a Telltale lead group (each campaign a group pushes to keeps its own copy), and add the fields its variables need, shared by every group or only this one. Use when the user types /import-template or asks to import an Instantly campaign into Telltale.
argument-hint: "<Instantly campaign link or id> [folder name] [group: memo or no memo] [Telltale offer id]"
disable-model-invocation: true
---

Arguments: `$ARGUMENTS` (an Instantly campaign link or id, an optional folder name, an optional group, an optional
Telltale offer id).

A folder's leads are split into groups (`memo`: a full memo and its link; `no_memo`: only the written lines). Each
campaign a group pushes to is attached to the group with its own copy, and the group's written lines must read right
in every one of them. Fields belong to the campaign: shared by every group, or only one group's.

Reach Telltale's data only through the Telltale tools, and Instantly's only through the claude.ai connector
**Instantly MCP** (`mcp__claude_ai_Instantly_MCP__<tool>`). Never query a database or look for ids anywhere else. If a tool is missing or fails, stop and report it.

1. **Instantly campaign.** Take the id from the link: the part after `/campaign/` (a UUID), e.g.
   `https://app.instantly.ai/app/campaign/<id>/editor`. No id given: once the group is known (step 2), suggest the
   campaign it pushed to last (its attached campaigns in Telltale `list_groups`); else call Instantly
   `list_campaigns` and ask which.
2. **Telltale campaign, folder and group.** Use the offer id from the arguments if given. Otherwise call Telltale
   `list_offers` and ask which campaign gets this copy, always offering a new one: the existing campaigns, plus "New
   Telltale campaign named <the Instantly campaign's name>". For a new one, ask the memo format (`reader`: a memo
   about the person; `sends`: a proposal of seats at accounts their team wants), then call Telltale `create_offer`
   with `name` (the Instantly campaign's name unless the user gave another) and `memo_format`. It starts with the
   locked fields only (email, first_name, last_name, company_name, website, linkedIn, job_title, city, company_size,
   memo_url); this import adds the custom ones. If `create_offer` says the id exists, show that campaign and ask
   whether to use it.
   **Folder.** Call Telltale `list_folders` with the offer. Match the folder from the arguments by name (if several
   match, show them with kind, filter or file and date, and ask). None named: ask which folder. A new campaign has no
   folder yet: the copy waits until one is made (New folder in the web UI, `/source`, or a lead file); say so, add
   the fields (step 5, from the Instantly copy's variables, read with Instantly `get_campaign`), and stop.
   **Group.** Call Telltale `list_groups` with the folder. One group: use it. Several: ask which group this campaign
   is for, in plain words ("the people with a memo, or the lines-only people?"). A memo vs no-memo test usually gives
   each group its own campaign.
3. **Before replacing.** If the campaign is already attached to the group, call Telltale `get_email_template` with
   `group_id` and `campaign_id`. If its copy was typed or edited in Telltale (its source is not this campaign), say so
   and ask before replacing it. Copy from this same campaign: replace without asking.
4. **Bring the copy in.** Call Telltale `import_email_template` with `group_id` and `campaign_id`: it reads the
   campaign's steps and variants from Instantly, replaces the group's copy of it and attaches the campaign to the
   group if it was not yet. Telltale never writes copy back to Instantly.
   If it fails because Telltale cannot reach Instantly and the campaign is already attached: read it with Instantly
   `get_campaign`; from `sequences[0].steps` build each step (`delay_days` = `delay`, or `delay` ÷ 24 rounded up
   when `delay_unit` is `hours`; each variant `{ subject, body, enabled: !v_disabled }`, `body` exactly as Instantly
   sends it, never rewritten, fixed or trimmed), then call Telltale `save_email_template` with `group_id`,
   `campaign_id`, `steps`, `source_campaign_id` and `source_campaign_name`. Not attached yet: say the copy could not be
   read and stop.
   A Sendr campaign has no email copy: to tie one to the group ahead of a push, call Telltale `attach_campaign` with
   `group_id`, `channel: "sendr"`, `campaign_id` and `campaign_name`.
5. **Fields.** Read `problems` from the result. For each `{{name}} is in the copy but no active field fills it`:
   - Instantly fills it itself (sender name, signature, dates): ignore.
   - Personalised text Claude writes per lead (`line4`, `line6`, `opener`, anything like a sentence about the
     person): a `written` field. Draft an instruction, an example and a max length from its `slots` (the text before
     and after it in each enabled variant) and from how existing written fields are phrased (Telltale
     `list_fields`). Also say who gets it, with your suggestion: **every group** when the other groups' campaigns use
     it too, else **only this group**. If writing it needs one person at one of the lead's accounts (a seat teaser),
     say so: it marks the field as needing a target, so research finds one. Show the drafts and ask the user to
     approve or change them. Then Telltale `save_field` with `kind: "written"`, `required: true`, `group_id` (this
     group's id, or left out for every group) and `needs_target` when it needs one.
   - Anything else (`city`, `title`, `industry`, `linkedIn`…): a `lead` field copied from the lead file. Add it
     without asking, for every group: Telltale `save_field` with `kind: "lead"`, `source_key` = the variable name.
     Tell the user lead files need that column (or `/source` must set that attribute).
   - **`{{memo_url}}` in a no-memo group's copy** is a problem no field can fix: these people get no memo. Say so in
     plain words and ask the user to use a campaign without the memo link for this group, or change the copy in
     Instantly and import it again.
6. **Check.** Call Telltale `get_email_template` with `group_id` and `campaign_id` again. Report: the folder and group,
   the Instantly campaign imported, steps and enabled variants per step, variables, fields added (and for whom), and
   any problems left (pushing this group to this campaign stays blocked while any remain). Show each written field's
   slots so the user sees where line4/line5 land; a written field with no slots is not in this copy (it is written
   but not sent with this campaign).
7. **A new campaign** also needs its brief in `offers/<id>.md` before `/write` can write memos for it (who reads
   the memo, what we do, proof, the ask). Say so; the brief is a vault note, so write it only when the user asks.
   `/source` needs no plan: it builds its filter in Telltale.
8. **Leads already written.** Lines saved before this copy was attached were not checked against it. If the group
   already has written leads (its `ready` count in `list_groups`), say so and offer `/revise` for any whose lines do
   not fit the new slots. A new written field is missing on them: offer to write just that line from what was already
   found (the write skill's "Fill a line added later"), with no new research.

Never edit the copy in Instantly. Never invent a written field's instruction without the user's approval.
