---
id: proposal-campaign
type: rule
status: settled
summary: "What a proposal's writer writes beyond the fixed template, what may be said about us, the objects and their budget."
tags: [memo, sends, objects]
updated: 2026-12-15
---

# Proposal campaign

Answers: *what do the writers write for a proposal, what may an object be, and what is never said about us?*

There are no per-campaign briefs. The reader of a memo is whoever is in the lead's folder: every lead the operator
imported or sourced gets its memo, with no screening on company size, industry or title, and no "off-target" verdict.
Who the campaign is for, and what it says about us, is what the campaign holds in Telltale (its email copy, its
fields, `list_offers`), not a note in this vault.

## What may be said about us

Only what the app's template already says (below) and what the campaign's own email copy says. The writer adds no claim
about Creative Outbound, Danilo, clients, results, years, team size, terms or money. Never name Ryan's company.

## The fixed parts: the template

Every line that is the same in each proposal is in the app's template (the app's `proposal-template.ts`), not in the
memo, and the writer never writes it: the signer, the P.S. and photo, the quick win (Ryan and Amex), "Other teams
have run this play", the price, the ask, the three bets' fixed lines and rules, the letter, `roles`, `packing`, the
standing gift limits, the scoreboard and Part B's fixed lines and tiles. To change one, change the template; every
proposal changes with it. The writer and the fact-checker can trust these and never repeat them anywhere else.

- **Other teams** are other people's words and results, each with its source, only in their own section.
- **The price** is only in Part B. Never a discount, another minimum, or a fee for the seats: Part A shows only what
  the objects, plays and notes cost.

## What the writer writes

The memo-writer writes the parts in [Proposal parts](proposal-parts.md), as [Proposal voice](proposal-voice.md) and
[Proposal seat](proposal-seat.md) say. What stays fixed:

- **Who writes the cards:** the buyer, by hand, in their own words. The AE emails come from the account's AE on the
  buyer's team.
- **`first_bet`:** who goes first and why now; who hears only after a colleague has met.
- **The play (week 1),** a small printed or made piece to the person's team the week before the object, showing
  something about their own business from outside, e.g. a one-page map of their stores' systems ($75), a metal card
  with a month-end view of what each store's systems cost ($90), a deal jacket showing how a deal moves through their
  stores ($120), a piece that marks their milestone ($135), a timing sheet with every region on one page ($60), four
  postcards a year ($14 each). A seat that waits for a colleague has no play: `steps[0]` is "⏸️ Nothing yet. <name>'s
  meeting comes first", $0, no email.
- **The note:** an A6 cotton card, $10 (`note_cost`). Its step reads "📝 Your handwritten note asking for <the ask>"
  (or "…, nothing to ask").
- **`gift_limits`:** only what these accounts need, e.g. "<Accounts> are public companies, and most public companies
  cap vendor gifts at around $100–250." (name an account as public only if a fact says so).
- **`part_b`:** `smaller` the account groups below the biggest; `example` one real account below the seats, from the
  buyer's facts or a target's (`headline` "Here's what one <account kind> would get", `lines` who runs it and the one
  true detail); `examples` the four captions: the AE's email (four plain lines built on the one true detail, no deck,
  no logo), the page the link opens, the memo (one printed page about their own news, one line for each person on the
  committee), the bigger piece (the Part A object for that one person).

## Objects and budget (for the seats)

- An object should fit a $40 to $1,000 budget. A seat with a reason to go bigger (a build day or a gift in their name
  for the cause they lead) may go higher; the TL;DR names any seat over $2,000 with the total without it, and its
  `why` line is marked ==yellow== until it is quoted.
- The fallback is available now and costs at most half the object.
- Real and specific beats expensive: a framed original from the year that matters, a vintage piece tied to what they
  did, a made-to-order item tied to their own words. No branded swag, no gift cards, no cash equivalents.
- A gift in their name goes to the charity, not the person. Never send to a home address.
- Never anything about health, family or money troubles, even when it is public.
- Vintage and secondhand pieces are bought the week before their wave, so a fallback can still ship on time.

Related: [Proposal voice](proposal-voice.md) · [Proposal parts](proposal-parts.md) · [Proposal seat](proposal-seat.md)
