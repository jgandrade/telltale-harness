---
name: push
description: Push ready Telltale leads to an Instantly (email) or Sendr (LinkedIn) campaign, after a preview and the user's yes. Use when the user types /push.
argument-hint: "[instantly|sendr] [campaign name or id] [folder name] [offer id]"
disable-model-invocation: true
---

Arguments: `$ARGUMENTS` (optional channel `instantly` or `sendr`, optional campaign name or id, optional folder
name, optional offer id).

Channel: `instantly` (email) unless the arguments or the user say Sendr or LinkedIn. Pass the same `channel` to
every tool below.

Offer: use the offer id from the arguments if one was given. Otherwise call Telltale `list_offers`; if it
returns one offer, use its id, and if it returns several, show them and ask which one. Reach Telltale's data only
through the Telltale tools. Never query a database or look for ids anywhere else. If a
tool is missing or fails, stop and report it.

0. From `list_offers`: if the offer's `booking_url` is empty, every memo page's booking button goes nowhere. Say
   so and ask whether to push anyway before going on.
1. Folder (optional): if the arguments or the user name a folder, call Telltale `list_folders` and match it by name
   (names need not be unique: if several match, show them with their kind, filter or file and date, and ask). Pass
   its id as `folder_id` to `preview_push` and `push_leads`: only its leads are pushed.
   Call Telltale `list_campaigns` with the channel. Match the campaign from the arguments by id or name. If none was
   given, suggest the folder's remembered one (`instantly_campaign_id` or `sendr_campaign_id` from `list_folders`),
   else for Instantly the campaign the folder's email template was imported from (Telltale `get_email_template`
   with the `folder_id`: `template.source_campaign_id`). If the Instantly campaign is not that source campaign, say
   its copy may not fit the written lines and offer `/import-template` for the folder first. Every folder in the
   push needs its own email template; `preview_push` names a folder whose copy blocks it. If several match or there is nothing to suggest, show the
   active campaigns and ask which one.
2. Call Telltale `preview_push` with the offer and the campaign (and `lead_ids` or `icp` if the user narrowed
   it, and `limit` if they said how many, e.g. "100 today": the next ready leads, oldest memo first). Show the counts per status and, for held leads, why (already pushed, missing field, rewrite requested, no
   memo, no email yet: Telltale `set_lead_email` once the email is found; no LinkedIn: Sendr needs the person's
   LinkedIn URL; in another campaign: already pushed to another campaign of this channel, held unless the user
   wants them in both, then `allow_other_campaigns: true`). With a `limit`, say how many ready leads stay for later. For Sendr, also name the `unmapped` fields: they are not sent because the Sendr campaign has no
   column for them. If the preview says the Sendr campaign needs a column, tell the user to add it in Sendr.
   For `instantly`, check the addresses before step 3 (see "Check the emails" below).
3. Ask: "Push N ready leads to <channel> · <campaign>?" Do nothing else until the user says yes to that number,
   channel and campaign.
4. Make one idempotency key for this yes (8 to 100 letters, digits, `-`, `_`, `:`, for example
   `push-2026-12-12-partners-q1-4b9e`). Call Telltale `push_leads` with the preview's `next` as `lead_ids`
   (for `instantly`, only the ids that passed the email check),
   `campaign_id`, `campaign_name`, `channel`, the same `allow_other_campaigns`, the `folder_id` if any, the
   `idempotency_key`, and `confirm: true`. If the call times out or fails on the network, call it again with the
   same key: a repeat returns the batches already made and uploads nobody twice. Never reuse the key for another push.
5. Report each batch: uploaded, skipped, failed and any error. If a batch failed, offer
   Telltale `retry_push_batch` and run it only after another yes.

Never push without the yes from step 3. Never push leads the preview did not mark ready.

## Check the emails (Instantly only)

Pushing does not check addresses, so check the preview's `next` leads first. Get their addresses with Telltale
`list_leads` (`stage: "ready"`, and `folder_id` if any; read every page). Sendr sends on LinkedIn: skip this check
there, but on either channel push only leads that have both an email and a LinkedIn URL, and name any held.

1. **Hold personal addresses.** Take out every lead whose address is at a free mail provider (gmail.com,
   googlemail.com, yahoo.*, hotmail.*, outlook.com, live.com, icloud.com, me.com, aol.com, proton.me,
   protonmail.com) or that the GetLeads lookup returned as personal. Cold email goes to work addresses only; these
   people are reached through Sendr, if they have a LinkedIn URL. The user may name ones to include anyway.
2. **Quote, then ask once.** Call GetLeads `quote_email_validation` with up to 20 of the addresses that are left, for
   the wallet balance. Ask: "Check <n> addresses for bounces for $<n × 0.0005> from your GetLeads wallet (balance
   $<x>)?" It is cash from the wallet, not plan credits. A yes covers every batch of this push.
3. **Verify.** `verify_emails` with `confirmed: true`, 20 at a time. For each job, `check_email_validation` until it is
   completed, then `get_email_validation_result`. Over 200 addresses, write them to `.telltale/verify-emails.csv`,
   give the user the `create_email_validation_upload_link` URL to upload that file, and poll the job it starts.
4. **Keep only `valid`.** Hold `invalid`, every other result, and any address the wallet could not cover. Report the
   counts and name the held leads with their result. An `ambiguous` address is often a catch-all domain: include it
   only if the user says so.

If the GetLeads tools are not connected or the user says no to the check, say the addresses are unchecked and ask
whether to push them anyway. Telltale stores no verification result and the web UI's Push button does not check, so
an address is checked again at its next push.
