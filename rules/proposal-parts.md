---
id: proposal-parts
type: rule
status: settled
summary: The parts of a v16 proposal the writer writes (the template fills the rest), and the memo's own fields.
tags: [memo, sends]
updated: 2026-12-11
---

# Proposal parts

Answers: *what parts does a proposal memo (format `sends`) have, and what goes in each?*

The page and the Google Doc are Danilo's v16 proposal, section for section, and nothing else. **The campaign's memo
template lays out every section** (v16: cover, letter, contents, TL;DR, quick win, Part A, the map, why this order, the
seats, other teams, how it runs, Part B, the closing banner and "Reply …"), in v16's type, sizes and colors, from one
stored record per memo (`memo_versions.page`). **The writer writes only the parts below**; the template fills every
other line when the memo is saved (the app's `proposal-template.ts`), with the buyer's name,
company, counts, totals and weeks put in: the headings, the title and subtitle, the cover caption and footnote, the
quote, the letter, the signature and P.S., the TL;DR's opening, bets 2 and 3 and its close, the quick win, Part A's
lines and callouts, "Why this order?", other teams, the three roles, packing, the standing gift limits, the scoreboard,
Part B's fixed lines and tile labels, the price and the closing banner. **Never write a section, heading or line of
your own**: there is nowhere for it to go. To change a fixed line for every new memo, change the template; to change it
on one memo, an admin edits that memo's sections in Telltale (Memos → Edit sections), which saves a new version. The
app also does the math: each seat's all-in, the map's costs, and the TL;DR's total with a 20% buffer ("including a
buffer for vintage pieces that come in pricier"; a line over $2,000 is named, and dropping it drops its buffer too).
One success rule ("If 3 of the first 8 take a meeting within 30 days of your note …") is used in the TL;DR and Part A.

Every `lines` field is one short sentence per line, with `**bold**` and `==yellow==` marks
([Proposal voice](proposal-voice.md)).

| Part | Rule |
| --- | --- |
| `prepared_for` | "<Buyer full name> · <title>, <company>". The cover prints "MADE TO ORDER FOR …"; the template takes the first name and the company from it. |
| `market` | Four lower-case words for the buyer's market: `groups` ("dealer groups"), `group` ("dealer group"), `signers` ("dealer principals") and `unit` ("rooftops"). They fill "your two biggest dealer groups", "Dealer principals don't read vendor email." and "a memo about their own rooftops". |
| `first_bet` | 1 to 3 lines (200 characters at most) inside the first bet, after its opening line and before its rule: where wave 1 starts and why now ("I'd start with AutoNation, Hendrick and Lithia: a new technology chief, a 50th year and new stores."). |
| `waves` | 1 to 6, each `name` ("Wave 1", "Long game"), `when` ("Week of Dec 14 · something is happening right now", 80 characters at most), `emoji` (🔥 now, 📈 steady, 📅 after the holidays, 🌱 long game) and `why` (300 characters at most): one or two lines naming the accounts and the moment ("AutoNation's new technology chief, Hendrick's 50th year … The moment does half the work."). Every wave has a seat. |
| `seats` | One per saved target, wave by wave, the account that matters most first. Seat 1 is the strongest object: the cover shows it. See [Proposal seat](proposal-seat.md). |
| `calendar` | `weeks` the plan spans ("Jan 4"), `pause_weeks` among them (holidays), one row per wave (`box_week`, `note_week` a week later or null), and a one-line `caption` ("Nothing lands over the holidays, so wave 1's notes land the week of Jan 4."). Wave 1's box week is the ask's ship week. Each wave lands after `reply_by`, with 2 to 3 weeks to buy and build a rare piece; nothing lands over the holidays. |
| `reply_by` | The day the buyer's yes is needed for wave 1 to ship on time ("Dec 4"), or null. Internal: Telltale shows it to the team; the page and the Doc never do. |
| `public_accounts` | The seat accounts a fact says are public companies ("AutoNation", "Penske"). The template writes v16's line: "AutoNation and Penske are public companies, and most public companies cap vendor gifts at around $100–250." |
| `gift_limits` | 0 to 3 lines only these accounts need: a published gift policy or a ban. The template adds the standing limits. |
| `part_b.smaller` | Who gets the lighter recipe, lower case: "smaller dealer groups", "the general managers at each rooftop". |
| `part_b.example` | One real account from the buyer's list: a `headline` ("Here's what one group would get") and 1 to 3 `lines` about that account. |
| `part_b.examples` | Exactly 4 `caption`s, in the order of the template's tiles: the AE's email, the page the link opens, the memo for the team below the signer, the bigger piece if they reply. `/images` makes their pictures (201 to 204). |
| `seats[].comment_name`, `seats[].comment_why` | Each seat's two Google Doc comments, as v16 has them ([Proposal seat](proposal-seat.md)). |
| `checks` | Every ==yellow== line, named: "Jeff Parent: confirm the COO title with a second source." Internal: Telltale lists them for the AE; the page and the Doc never show them (v16 has no such section). Empty only when nothing is yellow. |
| `open_questions` | What you are not sure about yet, for Telltale only (never on the page or in the Doc: the client sees every Doc comment): "Wave 3 · Should Penske wait for the contract term?" |

## The memo's own fields

The memo's own `headline`, `true_detail`, `body`, `cta` and `variables` are about the buyer, from the buyer's facts:
`headline` at most 12 words about their accounts; `true_detail` their own detail (their timing signal when there is
one); `body` 60 to 110 words, the letter's opening in short; `line5` names their accounts in their market's words. No
`gift_ideas` and no `seat`.

`cta` comes from the campaign's own copy: the ask its emails make and its booking link (`booking_url`, and `cta` when
the campaign has one, from `list_offers`), which the writer and the fact-checker are given. None is invented: no other
ask, length of meeting or link. An example in a helper's prompt ("Book 30 minutes with Danilo") is only an example.

Related: [Proposal voice](proposal-voice.md) · [Proposal seat](proposal-seat.md)
