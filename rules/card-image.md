---
id: card-image
type: rule
status: settled
summary: The photo of the buyer's handwritten card on a proposal seat (gift_index 300 + n), every word exact.
tags: [images, sends, seat]
updated: 2026-12-14
---

# Card image

Answers: *how is the handwritten card on a proposal seat pictured, and how is it checked?*

A photograph of the card the buyer writes by hand, the picture beside the object on every seat. The slot's `text`
is the card's exact words: `<name> — <note>`. Sign it with the buyer's first name (the lead's first name).

- A deckle-edged cream cotton card, lying slightly turned on a dark walnut desk with its envelope and a fountain
  pen, warm side light, at a 3:2 crop.
- The words handwritten in blue fountain-pen ink, in three parts: `<name> —` on the first line, the note below it,
  `— <buyer's first name>` at the bottom right. Put the exact words in quotes in the prompt and say "spelled exactly".
  Also say in the prompt that the quotation marks only mark the words and are not written on the card (the
  generator copies them otherwise).
- Nothing else on the card: no printing, no logo, no border.
- Before uploading, look at the picture and read every word. Every word must match the text exactly, with nothing
  extra or missing. If one is wrong, generate again (at most 3 tries); if it is still wrong, leave the slot empty
  and name the seat in the report.

Related: [Gift images](gift-images.md) · [Proposal seat](proposal-seat.md)
