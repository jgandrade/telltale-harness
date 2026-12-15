---
name: push
description: Push ready Telltale leads of one lead group to an Instantly (email) or Sendr (LinkedIn) campaign, as many as the user says, after a preview and the user's yes. Use when the user types /push.
argument-hint: "[instantly|sendr] [how many] [campaign name or id] [folder name] [group: memo or no memo] [offer id]"
disable-model-invocation: true
---

Arguments: `$ARGUMENTS` (optional channel `instantly` or `sendr`, optional number, optional campaign name or id,
optional folder name, optional group, optional offer id). "Push 100 of the no-memo ones to campaign X" names all of
them.

Channel: `instantly` (email) unless the arguments or the user say Sendr or LinkedIn. Pass the same `channel` to
every tool below.

Offer: use the offer id from the arguments if one was given. Otherwise call Telltale `list_offers`; if it
returns one offer, use its id, and if it returns several, show them and ask which one. Reach Telltale's data only
through the Telltale tools. Never query a database or look for ids anywhere else. If a
tool is missing or fails, stop and report it.

A folder's leads are split into groups: `memo` (each person gets a full memo, and its link goes out) or `no_memo`
(only the written lines go out, no memo link). The campaign and the number are chosen at each push: a no-memo group
of 2,000 can send 100 to one campaign today and 300 to another next week. One push is one group to one campaign.

0. From `list_offers`: if the offer's `booking_url` is empty, every memo page's booking button goes nowhere. Say
   so and ask whether to push anyway before going on (memo groups only: a no-memo group sends no page).
1. **The group first.** Find the folder with Telltale `list_folders` (match it by name; names need not be unique: if
   several match, show them with their kind, filter or file and date, and ask; none named and several have ready
   leads: show them with their ready counts and ask). Call Telltale `list_groups` with its `folder_id`. One group:
   use it. Several: show each in plain words (name, "with memo" or "lines only", how many are ready, the campaigns it
   went to) and ask which one, unless the user already said ("the no-memo ones").
2. **Then the campaign.** Call Telltale `list_campaigns` with the channel. Match the campaign from the arguments by
   id or name. If none was given, suggest the group's campaign pushed to last (its attached campaigns in
   `list_groups`, newest push first), else show the active campaigns and ask. Each campaign a group pushes to keeps
   its own copy, attached to the group: a campaign the group has never pushed to is checked against its copy in
   Instantly now and attached to the group by the push. The lines were written for the group's other copies, so
   offer to bring the new campaign's copy in first (the import-template skill, for this group) when the preview
   holds leads for it.
3. **Then how many.** Use the number the user gave. Otherwise ask, with your suggestion first: every ready lead of the
   group (from `list_groups`), or a smaller test batch.
4. Call Telltale `preview_push` with `offer_id`, `campaign_id`, `channel`, `folder_id`, `group_id` and `limit` (and
   `lead_ids` or `icp` if the user narrowed it). Show the counts per status and, for held leads, why (already pushed,
   missing field, rewrite requested, not written yet, no email yet: Telltale `set_lead_email` once the email is found;
   no LinkedIn: Sendr needs the person's LinkedIn URL; in another campaign: already pushed to another campaign of
   this channel, held unless the user wants them in both, then `allow_other_campaigns: true`). Say how many ready
   leads stay for later.
   - **Missing a line.** `fill` counts the leads held per missing field: the campaign's copy uses a line they do not
     have yet. Offer to write it from what was already found (the write skill's "Fill a line added later"), then
     preview again.
   - **No-memo group.** Its leads go out without a memo link; a copy that uses `{{memo_url}}` is a problem the
     preview names: say "this campaign's email has a memo link, and these people have no memo", and ask for another
     campaign or a change to the copy in Instantly.
   - For Sendr, also name the `unmapped` fields: they are not sent because the Sendr campaign has no column for
     them. If the preview says the Sendr campaign needs a column, tell the user to add it in Sendr (a no-memo group
     needs no memo link column).
   For `instantly`, check the addresses before step 5 (see "Check the emails" below).
5. Ask: "Push N ready leads of <group> to <channel> · <campaign>?" Do nothing else until the user says yes to that
   number, group, channel and campaign.
6. Make one idempotency key for this yes (8 to 100 letters, digits, `-`, `_`, `:`, for example
   `push-2026-12-12-partners-q1-4b9e`). Call Telltale `push_leads` with the preview's `next` as `lead_ids`
   (for `instantly`, only the ids that passed the email check), `campaign_id`, `campaign_name`, `channel`, the same
   `allow_other_campaigns`, `folder_id`, `group_id`, the `idempotency_key`, and `confirm: true`. If the call times out
   or fails on the network, call it again with the same key: a repeat returns the batches already made and uploads
   nobody twice. Never reuse the key for another push.
7. Report each batch: uploaded, skipped, failed and any error, that the campaign is now attached to the group (its
   next push suggests it), and how many ready leads of the group are left. If a batch failed, offer Telltale
   `retry_push_batch` and run it only after another yes.

Never push without the yes from step 5. Never push leads the preview did not mark ready.

## Check the emails (Instantly only)

Pushing does not check addresses, so check the preview's `next` leads first. Get their addresses with Telltale
`list_leads` (`stage: "ready"`, `folder_id` and `group_id`; read every page). Sendr sends on LinkedIn: skip this check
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
