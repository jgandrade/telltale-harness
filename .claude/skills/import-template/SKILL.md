---
name: import-template
description: Import an Instantly campaign's email copy into a Telltale campaign's email template, and add the fields its variables need. Use when the user types /import-template or asks to import an Instantly campaign into Telltale.
argument-hint: "<Instantly campaign link or id> [Telltale offer id]"
disable-model-invocation: true
---

Arguments: `$ARGUMENTS` (an Instantly campaign link or id, optional Telltale offer id).

Reach Telltale's data only through the Telltale tools, and Instantly's only through the claude.ai connector
**Instantly MCP** (`mcp__claude_ai_Instantly_MCP__<tool>`). Never query a database or look for ids anywhere else. If a tool is missing or fails, stop and report it.

1. **Instantly campaign.** Take the id from the link: the part after `/campaign/` (a UUID), e.g.
   `https://app.instantly.ai/app/campaign/<id>/editor`. No id given: call Instantly `list_campaigns` and ask which.
2. **Telltale campaign.** Use the offer id from the arguments if given. Otherwise call Telltale `list_offers` and
   ask which campaign gets this copy, always offering a new one: the existing campaigns, plus "New Telltale
   campaign named <the Instantly campaign's name>". For a new one, ask the memo format (`reader`: a memo about the
   person; `sends`: a proposal of seats at accounts their team wants), then call Telltale `create_offer` with
   `name` (the Instantly campaign's name unless the user gave another) and `memo_format`. It starts with the
   locked fields only (email, first_name, last_name, company_name, website, linkedIn, memo_url); this import adds
   the custom ones. If `create_offer` says the id exists, show that
   campaign and ask whether to use it.
3. **Read the copy.** Call Instantly `get_campaign` with the id. From `sequences[0].steps`, build each step:
   `delay_days` = `delay` as Instantly gives it (when `delay_unit` is `hours`, divide by 24 and round up), and
   each variant `{ subject, body, enabled: !v_disabled }`. Keep `body` exactly as
   Instantly sends it (HTML). Do not rewrite, fix or trim copy.
   If the Instantly connector is missing, call Telltale `import_email_template` with `offer_id` and `campaign_id`
   instead (it needs Telltale's own Instantly key) and go to step 5.
4. **Before replacing.** Call Telltale `get_email_template`. If it already has a template from a different source
   (or typed in Telltale), say which and ask before replacing it. The same source: replace without asking.
   Then call Telltale `save_email_template` with `offer_id`, `steps`, `source_campaign_id` and
   `source_campaign_name`.
5. **Fields.** Read `problems` from the result. For each `{{name}} is in the copy but no active field fills it`:
   - Instantly fills it itself (sender name, signature, dates): ignore.
   - Personalised text Claude writes per lead (`line4`, `line6`, `opener`, anything like a sentence about the
     person): a `written` field. Draft an instruction, an example and a max length from its `slots` (the text before
     and after it in each enabled variant) and from how existing written fields are phrased (Telltale
     `list_fields`). Show the drafts and ask the user to approve or change them. Then Telltale `save_field` with
     `kind: "written"`, `required: true`.
   - Anything else (`city`, `title`, `industry`, `linkedIn`…): a `lead` field copied from the lead file. Add it
     without asking: Telltale `save_field` with `kind: "lead"`, `source_key` = the variable name. Tell the user lead
     files need that column (or `/source` must set that attribute).
   For each `written field X is not used anywhere in the copy`: ask whether to turn it off (Telltale
   `archive_field`) or keep it (the copy may be about to change). Do nothing until they answer.
6. **Check.** Call Telltale `get_email_template` again. Report: the Instantly campaign imported, steps and enabled
   variants per step, variables, fields added, and any problems left (pushing stays blocked while any remain).
   Show each written field's slots so the user sees where line4/line5 land.
7. **A new campaign** also needs its brief in `offers/<id>.md` before `/write` can write memos for it (who reads
   the memo, what we do, proof, the ask). Say so; the brief is a vault note, so write it only when the user asks.
   `/source` needs no plan: it builds its filter in Telltale.
8. **Existing memos.** Written lines saved before this copy were not checked against it. If the campaign already
   has ready memos (Telltale `memo_stats`), say so and offer `/revise` for any whose lines do not fit the new slots.

Never edit the copy in Instantly. Never invent a written field's instruction without the user's approval.
