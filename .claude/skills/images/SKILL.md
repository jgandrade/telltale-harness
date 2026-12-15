---
name: images
description: Generate and upload the pictures of ready Telltale memos (gift ideas, seat objects, proposal objects, handwritten cards and Part B examples), and capture proposal seats' LinkedIn profiles in the operator's own Chrome. Use when the user types /images.
argument-hint: "[how many memos, default 5, max 50] [folder name] [offer id]"
disable-model-invocation: true
---

Arguments: `$ARGUMENTS` (count, default 5, max 50; optional folder name; optional offer id).

Offer: use the offer id from the arguments if one was given. Otherwise call Telltale `list_offers`; if it
returns one offer, use its id, and if it returns several, show them and ask which one. Reach Telltale's data only
through the Telltale tools (and `node scripts/image-generate.mjs` and `node scripts/memo-image.mjs` for image files on disk). Never query a database
or look for ids anywhere else. If a tool is missing or fails, stop and report it.

Folder (optional): if the arguments name a folder, call Telltale `list_folders` with the offer and match it by
name. Names need not be unique: if several match, show them (kind, filter or file, date made) and ask which one.
Pass its id as `folder_id` to every tool below that takes one, so only that folder's leads are used.

**No-memo leads get no pictures.** A lead in a no-memo group has only its email lines (a lines memo: no page, no Doc,
`page_url` null in `get_memo`). Skip any such memo wherever it shows up, and never ask about pictures for a folder or
group that is no-memo only.

**Never open a generated picture.** No session or helper reads, views or reviews a picture it made (no Read on the
image file), for any slot or generator: the prompts are tested, and every opened picture is re-read on every later
step. Upload it as made. Say this in every picture helper's task. A picture is looked at or remade only when the
operator asks. (The check of a LinkedIn capture, step 4e below, is not a generated picture and stays.)

1. Call Telltale `connection_status`. If `images` is false, say image storage is not set up (S3 and
   CloudFront settings) and stop.
2. Read [rules/image-generator.md](../../../rules/image-generator.md), [rules/gift-images.md](../../../rules/gift-images.md),
   [rules/seat-object-image.md](../../../rules/seat-object-image.md) and [rules/card-image.md](../../../rules/card-image.md), then `.telltale/image-generator.txt`: that file decides which generator to use;
   do not ask. Only if the file does not exist, ask the operator once with the choices in the image-generator note
   (BytePlus Seedream 5.0 flash first, as the suggestion) and create the file with the answer
   before going on. "No pictures" ends this skill here.
3. Call Telltale `list_memos_missing_images` with `{ "offer_id", "limit": <count> }` (and `folder_id`). Each item has
   `memo_id`, `name`, `company`, `true_detail` and `missing` (pictures without an image: `gift_index`, `title`,
   `text`). If it returns none and the offer's `memo_format` is not `sends`, say every ready memo has its images and
   stop.
   **With BytePlus (the default), no AI in the loop:** write every missing item's prompt into one jobs file per memo
   (`[{ "memo", "gift", "prompt", "out" }]`, done by one helper per memo that reads these notes), then run
   `node scripts/image-batch.mjs --jobs <file> --parallel 6`: it generates and uploads them all, cards included
   (no read-back). Then go to step 7. Steps 4 and 5 below describe one picture by hand.
4. For each missing item, write the prompt as those notes describe and generate the image with
   the chosen generator. `gift_index` 0 is the seat object: its title is the object and its text the plate; make
   the mockup photo ("What lands on their desk") from the seat-object-image note. On a `sends` memo:
   - `gift_index` n (1 to 30) is seat n's object: the title is the object and the text its plate. Make the same kind
     of mockup photo of that object, never a picture of the person. Seat 1's is also the cover.
   - `gift_index` 300 + n is seat n's handwritten card: the text is the card's exact words (`<name> — <note>`), signed
     with the lead's first name. Make the photo of the card from the card-image note's prompt, in 4 lines, and
     upload it without reading it back (short cards come out right; a note over 12 words goes back to the writer).
   - `gift_index` 201 to 204 are Part B's four tiles: the title names the tile ("Day 0 · An email from your AE",
     "Day 0 · The page the link opens", "For the team below the signer · The memo", "If they reply · The bigger
     piece") and the text is its caption. Make a mockup of what the caption shows (the email on a phone, the page on a
     laptop, the printed memo on a desk, the object), with no real person's face and no real company's logo.
   - `gift_index` 250 is seat 1's box, opened ("Every box is about them"): a black rigid mailer seen from above, lid
     off, the seat 1 object in black tissue, a card saying where it came from, and the handwritten note in its own
     envelope. Same look as the seat object mockups; no logo, no readable name.
5. Upload it:
   - The generator returned a public https link: call Telltale `set_memo_image` with
     `{ "memo_id", "gift_index", "image_url" }`.
   - The image is a file on disk: run `node scripts/memo-image.mjs --memo <memo_id> --gift <gift_index> --file <path>` (it needs `TELLTALE_MCP_TOKEN` in the shell; if it is not set, say so and stop).
   - If the generator gives neither, stop and report it.
   A failed upload (for example a file over 4 MB, or not PNG, JPEG or WebP) is reported for that picture; go on with
   the next one.
6. On a `sends` offer, capture the LinkedIn profiles (below).
7. For every memo that got a picture in this run, call Telltale `retry_doc` with `{ "memo_id" }` so its
   Google Doc shows the new pictures (the page shows them at once; the Doc is rebuilt only on a save or a retry).
8. Report one line per memo: the name, how many images were added, the LinkedIn captures taken and skipped (with
   why), and anything that failed.

An image replaces whatever that slot had. To take one off, use Telltale `remove_memo_image`. Images never
block a push: the page works without them.

## LinkedIn captures (proposal memos)

Seat n's LinkedIn capture goes at `gift_index` 100 + n. It is a real screenshot of the profile's top card (photo,
name, headline, company), taken in the operator's own Chrome, where they are signed in to LinkedIn, with Claude in
Chrome (tools `mcp__claude-in-chrome__*`). Research agents never fetch linkedin.com; only this step (and `/source`'s search for a lead's missing email or
website) opens a profile, once per seat, in the operator's browser.

**Only the person's top card, never the operator.** The page around the card is the operator's own LinkedIn: the top
bar (their photo under "Me", their notifications), the right column (ads that greet them by name, "People also
viewed"). None of it may be in a capture. The capture is cropped to the card alone: from the banner's top edge to
the line under the buttons, and from the card's left edge to its right edge.

**How.** Claude takes the capture itself with the `computer` tool's `zoom` on the card's region and
`save_to_disk: true`, which writes exactly that region to a file. If the saved file cannot be found or uploaded, the
operator snips the card instead (step 4g).

1. **Which seats.** For the `sends` memos of this run (those just written, or the ready ones from
   Telltale `list_memos`, up to the count), call Telltale `get_memo`. Seat n of `version.sends.seats` is
   target `target_id`; keep the seats whose target has a `linkedin_url` and whose slot 100 + n has no image yet (get_memo `images`). If
   none, skip this section.
2. **Always, without asking.** The operator's standing yes covers every proposal memo's captures: say in one line
   "Capturing <n> LinkedIn profiles in your Chrome (top card only)" and go on. Only the operator saying not to skips
   this section. If the Claude in Chrome tools are not available, say so and skip it. This runs inside the same session
   as the pictures, including in a wave (each session opens its own tab and works only in it), never as a later step.
3. **Start.** Load the tools in one ToolSearch call:
   `select:mcp__claude-in-chrome__tabs_context_mcp,mcp__claude-in-chrome__tabs_create_mcp,mcp__claude-in-chrome__navigate,mcp__claude-in-chrome__computer,mcp__claude-in-chrome__tabs_close_mcp`.
   Call `tabs_context_mcp`, then open one new tab with `tabs_create_mcp` and work only in it. Make the folder
   `inbox/linkedin/` if it is missing.
4. **Each seat, one at a time:**
   a. `navigate` the tab to the seat's `linkedin_url`. Take one `computer` screenshot to see the top card.
   b. **Is it them?** The name must match the target's, and the headline or current company must match the target's
      company or title. Read only the top card, only to answer this. Never copy anything from LinkedIn into a fact, a
      seat or a note.
   c. **Skip** when the page says the profile does not exist, or it is clearly someone else (another company, another
      field). Leave the capture empty and report it ("Seat <n>, <name>: no LinkedIn profile at the given link" or "…
      is someone else"); no rewrite is needed, since the seat page simply shows no LinkedIn picture.
      If it is them but the headline shows another title or company, capture it and also call Telltale `request_rewrite`:
      "Seat <n> (<name>): LinkedIn shows <title at company>. Add a check to confirm the current title."
   d. **Crop.** Scroll the page to the very top. From the screenshot, read the card's box: x from the card's left
      edge to its right edge (the left column only, never the right column), y from just under LinkedIn's top bar
      to the line under the buttons. First `hover` the pointer off the card (the empty page margin far right), or
      it shows in the picture. Then take `computer` `zoom` with that `region` and `save_to_disk: true`.
   e. **Check it.** Look at the zoomed picture. It must show the target's banner, photo, name and headline and
      nothing of the operator: not their name or photo, not the top bar, not the right column, no ad, no pointer. If any of that
      shows, narrow the region and zoom again (at most twice), else go to g.
   f. **File and upload.** Copy the saved file (the path the zoom returns) to `inbox/linkedin/<memo_id>-<n>.<ext>`,
      keeping its extension (png or jpg), then
      `node scripts/memo-image.mjs --memo <memo_id> --gift <100 + n> --file inbox/linkedin/<memo_id>-<n>.<ext>`.
      On success, move the file to `inbox/_imported/linkedin/`.
   g. **Fallback: the operator snips.** Only when e or f failed. Tell the operator: "Seat <n>, <name>: press
      Win+Shift+S and drag a box around the top card only, from the banner to the buttons under the headline; leave
      out the top bar and the right column. Reply ok, or skip." Take the newest PNG made after you asked in
      `$USERPROFILE/Pictures/Screenshots` (or `$USERPROFILE/OneDrive/Pictures/Screenshots`), check it as in e, move
      it to `inbox/linkedin/<memo_id>-<n>.png` and upload it as in f. If there is none (auto-save is off), ask the
      operator to save the snip there (Ctrl+S in the Snipping Tool window) and wait for "ok".
5. **Stop** if LinkedIn shows a sign-in page, a security check or a limit warning: tell the operator and end the
   captures; the rest stay for the next `/images`. Stop too after 2 failed tries of the same step.
6. Close the tab you opened.

On LinkedIn, only open the profile link and scroll to the top. Never click Connect, Follow, Message or any other
button, never open other pages, never read the rest of the profile, and never use LinkedIn's search.

A new version keeps a seat's capture while the seat's target and position do not change.
