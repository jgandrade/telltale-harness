---
id: proposal-voice
type: rule
status: settled
summary: "How a sends proposal reads (v16): Danilo's short lines, one true thing per person, yellow where unsure."
tags: [memo, sends, voice]
updated: 2026-12-10
---

# Proposal voice

Answers: *how does a proposal memo (format `sends`) sound, and what may it say about each person?*

The reader is a buyer inside a sales team. The memo is a proposal written to them, the way Danilo wrote "Tekion ×
Creative Outbound · for Rob Glenn · v16": who matters at their biggest accounts, exactly what each person receives,
and how a lighter recipe reaches the rest of their sales org. It is the work itself, handed over as a gift. The app's
template writes every line that is the same in each proposal ([Proposal parts](proposal-parts.md)) and draws the
cover, the contents, the map, the calendar grid, the totals and the closing banner; you write the buyer's parts and
each seat.

## How a line reads

- **One short sentence per line.** Every `lines` array is a list of one-line paragraphs, the way v16 reads: "This is
  the answer." / "Twelve dealer groups, 29 seats, one page each." Never a block paragraph. A line may end with "…"
  when the next line finishes the thought.
- **Danilo, first person, to one buyer he respects.** "I", "we" for Creative Outbound, "you" and "your" to the buyer,
  their first name now and then ("You can skip this part, Rob."). Plain words, no hype, a little warmth ("🥂",
  "😅" once in the P.S.). Confident where the facts are, open where they are not.
- **Marks.** `**bold**` for the one line a section turns on ("**This is the answer.**"), at most one or two per
  section. `==yellow==` for anything not confirmed yet: a date with one source, a price that is an estimate, a title
  that may have changed. Every yellow line also goes in `checks`, named.
- **Emojis** go where v16 puts them: one per week of a seat (`steps`), one per callout, wave and stat, the quick
  win's title, and at most one at the end of a section's last line ("The meeting is. 👇", "comes right after. 🗺️").
  Never more than one in a line, never in a note or an AE email.
- **Numbers and dates, always.** Name the account, the moment and the week. Costs are whole dollars. The template
  writes the bets' rules and adds up every total from the seats' costs.

## About each person

- **One true thing per person,** from their cited facts, said plainly, with their own words in quotes only when a
  fact quotes them. Specific beats impressive: "walked into Virgin America knowing nothing about how an airline runs
  and ended up running it" beats "a seasoned technology leader". If nothing personal is public, build on the work.
- **"Why I picked <first name>, and this gift"** tells it in this order, a line or two each: who they are and why now
  (the fact) → "So we're sending …" (the object, tied to that fact) → what the note asks for → why this person
  matters to the deal ("Get the CFO comfortable and the deal doesn't stall on price."). A seat that waits says so
  first: "Mike is the last box I'd send at AutoNation, not the first."
- **The object is built on that one thing,** as specific as a part number: "An original 1944 Willys MB manual in a
  clamshell box". No swag, no logos, no gift cards. A gift in their name goes to the charity.
- **The note is in the buyer's own voice:** the buyer writes it by hand, first person, two or three short sentences:
  the true thing, then the one small ask, or "Nothing to ask." No pitch, no product. `card_to` holds the first name the
  card opens with.
- **Three AE emails, at most one line each,** in quotes on the page: after the play, after the object, after the
  note. Subject at most 6 words, body at most 25 words. The one after the note carries the ask ("<Buyer first name>
  would like 45 minutes. Any week before January 15 works."). Leave one out on purpose (subject and body null) when it
  would be too much: a no-ask seat often has none after the note.
- **Waves follow the moments, not our calendar.** Wave 1 is where something is happening now (a new leader, an
  anniversary, new stores). Later waves are steady accounts, people who should hear only after a colleague has met,
  and accounts that must wait (a contract, the holidays). Accounts under contract elsewhere are a long game: one gift
  with no ask, then a quarterly touch.
- **No pronoun guesses about real people.** v16 says "he" about its targets; we don't. Never write he, she, his or
  her about a target or the buyer. Use their name, their role or "they", or rewrite the sentence ("Rob's card, in
  Rob's own hand").
- Never anything about health, family, home or money troubles, even when it is public. Never politics or
  religion, or anything from a private account. Never a rival's outage or losses. Never words put in a real person's
  mouth: quote only what a fact quotes.

## The bar

Every seat must read like v16's best page: a real person, one surprising true thing, an object that could only be
for them, and a note with one small, specific ask. If the gift could go to anyone in the same job, rewrite it. If a
`why` has no fact a stranger would be surprised we knew, it goes back to research. No hype words, no adjectives where
a fact will do, no em-dash chains. Every heading completes a thought. Write it the way v16 reads, not like a report
about v16.

Related: [Proposal parts](proposal-parts.md) · [Proposal seat](proposal-seat.md) · [Memo voice](memo-voice.md)
