---
id: card-image
type: rule
status: settled
summary: "The photo of the handwritten card on a proposal seat (gift_index 300 + n): 4 short lines, no read-back."
tags: [images, sends, seat]
updated: 2026-12-15
---

# Card image

Answers: *how is the handwritten card on a proposal seat pictured so its words come out right without a check?*

A photograph of the card the buyer writes by hand, the picture beside the object on every seat. The slot's `text`
is the card's exact words: `<name> — <note>`. Sign it with the buyer's first name (the lead's first name).

- A deckle-edged cream cotton card, lying slightly turned on a dark walnut desk with its envelope and a fountain
  pen, warm side light, at a 3:2 crop.
- **Short words, no check.** The note is at most 12 words with no quotation marks ([Proposal seat](proposal-seat.md)),
  so the card is 4 lines: `<name> —`, the note in 2 lines of 3 to 6 words, `— <buyer's first name>`. Tested on
  2026-12-15: 4-line cards came out right 8 of 8; 8- to 10-line cards had repeated or garbled lines in 1 of 6. A card
  made this way is uploaded without reading it back. A note longer than 12 words goes back to the writer to shorten
  before its card is made.
- The prompt, exactly in this shape (the AI writes only the lines):

  > Photograph of a handwritten card: a deckle-edged cream cotton card lying slightly turned on a dark walnut desk
  > with its cream envelope and a fountain pen, warm side light, 3:2 landscape crop. The card is written by hand in
  > blue fountain-pen ink, in large neat handwriting, with exactly these lines, one per line, in this order, each
  > line written once. Every word is spelled exactly as given:
  > Line 1: `<name>` —
  > Line 2: `<first half of the note>`
  > Line 3: `<second half of the note>`
  > Line 4 (bottom right): — `<buyer's first name>`
  > Write nothing else on the card: no quotation marks, no printing, no logo, no border, no extra words, no
  > punctuation after the name. The first line is at the top left, the last line is at the bottom right.

Related: [Gift images](gift-images.md) · [Proposal seat](proposal-seat.md)
