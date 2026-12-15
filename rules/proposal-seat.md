---
id: proposal-seat
type: rule
status: settled
summary: "One seat of a v16 proposal: why I picked them, the object, week by week, the note, the emails, the ask."
tags: [memo, sends, seat]
updated: 2026-12-15
---

# Proposal seat

Answers: *what goes in one seat of a proposal memo?*

A seat is one page of the proposal: "<n> · <name>", the company and role, the LinkedIn capture, the object and the
card side by side, "Why I picked <first name>, and this gift", "What happens, week by week", the total ("$585 All in
for Ravi, plus shipping.") and "👉 All I need from you on this one: …". The app adds the name, company, pictures and
totals; the writer writes the rest of the seat, and nothing outside these parts: the seat's layout, headings and
labels ("Week 1", "📨 Your AE emails", "What lands on their desk (mockup photo).") are the memo template's.

| Part | Rule |
| --- | --- |
| `role_line` | "Company · title (since when)", only from the facts: "AutoNation · EVP, Chief Technology & AI Officer (since Oct 1, 2026)". Name the source when it is only LinkedIn: "AutoNation · COO (LinkedIn, Nov 2026)". |
| `map_label` | The gift in a few words (50 characters at most, no parentheses or hedges), as v16's map and cover caption show it: "Retired Virgin America seatback screen on walnut", "Framed Ford stock certificate", "Five brass key tags, his name on 001". The object's full name, period and condition go in `object.name`. |
| `why` | "Why I picked <first name>, and this gift": 2 to 9 short lines (300 characters at most each) in Danilo's voice: 1 or 2 lines on the true fact (who and why now), 1 line on the object and how it ties to the fact with the plate text in quotes ("So we're sending …"), 1 line on what the note asks for, and optionally 1 line on why this person matters to the deal. Only from this target's facts. |
| `steps` | Three weeks, each an `emoji` and `what` lands, in a few words (90 characters at most): week 1 the play ("A one-page map of their stores' systems, sent to their team"), week 2 the object ("The Virgin America seatback screen, mounted on walnut"), week 3 the note ("Your handwritten note asking for 45 minutes"). A waiting seat's week 1 is ⏸️ "Nothing yet. Ravi's meeting comes first". |
| `all_i_need` | What the buyer does for this seat, after "All I need from you on this one:": "sign the card and keep 45 minutes open for Ravi." or, on a no-ask seat, "sign the card. No meeting ask on this one, on purpose." A no-ask seat (a founder or chair thanked, never gone around) sends no meeting request anywhere: not in the note, not in an email. |
| `wave` | The 0-based wave the seat ships in; `comment_name` says when and why then. |
| `when`, `true_thing`, `one_ask`, `talk_about`, `dont`, `how_sure` | Not written. Internal notes nothing on the page or in the Doc shows; a seat leaves them out (the app stores them empty). The plan's one-line `hook` and `one_ask` carry what they used to; an admin may still type them in Telltale. |
| `play` | Week 1, from the play list in [Proposal campaign](proposal-campaign.md), with its cost; "Nothing: <name>'s meeting comes first", cost 0, when the seat waits. |
| `object` | Name, plate (or null), availability tag (`available_now`, `made_to_order`, `hunt` with a backup, `in_their_name`) and its note, where, where_url, fallback and costs. The object-sourcer fills where, availability and costs; until then give your best estimate within the budget in [Proposal campaign](proposal-campaign.md) and `where_url` null. |
| `note`, `card_to`, `note_cost` | See the voice. The note holds one ask: a number of minutes, with whom, on what ("45 minutes with you and your architecture lead"). At most 12 words and no quotation marks, so the card photo comes out right ([Card image](card-image.md)). `note_cost` as [Proposal campaign](proposal-campaign.md) gives it ($10). |
| `emails` | Three, in the order play, object, note; subject and body both null for "📭 No email, on purpose". Any week can be one. Each body one or two short sentences (200 characters at most), as v16's: "Rob would like 45 minutes. Any week before January 15 works." |
| `cited_fact_ids` | This target's facts only. If no personal fact is sourced, the seat is built on a company milestone instead (the researcher marks it `company`); say so in `comment_why`. |
| `comment_name` | The Doc comment on the seat's name, in plain sentences: when it ships and why then, the order rule, what to verify before it ships. "Wave 1, week of Dec 14. Same week as Jeff, so they get the ask together." / "Wave 1, with Andrew. We never go around Andrew; Colton's ask is about running the stores, not buying." |
| `comment_why` | The Doc comment on "Why I picked …": one or two sentences on why this person moves the deal, said the way Danilo would say it to the buyer. Never open with a label like "Here's the payoff". "Tom is the one who has to like the price. If the cost-per-store math works for him, the deal doesn't get stuck in finance." The app adds "About $<all in>." and the source. |

Related: [Proposal voice](proposal-voice.md) · [Proposal parts](proposal-parts.md) · [Card image](card-image.md) · [Seat object image](seat-object-image.md)
