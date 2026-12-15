---
id: image-generator
type: rule
status: settled
summary: Which image generator a picture run uses (.telltale/image-generator.txt) and how to call each one.
tags: [images]
updated: 2026-12-15
---

# Image generator

Answers: *which generator makes the pictures, and how is each one called?*

The operator chooses the generator once, and that choice decides every picture run. It is kept in
`.telltale/image-generator.txt` (one line, e.g. `BytePlus, Seedream 5.0 flash`; that folder is the operator's own
and is not part of the vault). Every picture run reads that file and uses it without asking. Only when the file
does not exist does the run ask once, with the choices below (the first is the suggestion), and create the file with
the answer. To switch, the operator says so (then rewrite that file) or edits it. Never write the choice into this
note or any other vault note.

1. **BytePlus, Seedream 5.0 flash** (suggested), through `node scripts/image-generate.mjs`.
2. **Higgsfield, Seedream 4.5**, through the user's claude.ai Higgsfield connector.
3. **Figma** (`mcp__figma__generate_image`), file key `FsxkmPVRogp9IYLofnLfBm`.
4. **OpenAI (gpt-image)**, only if this session has a tool for it.
5. **No pictures**: memos work without them; picture runs then end at once.

An answer naming another generator or model counts too: use it as asked.

**BytePlus:** BytePlus ModelArk, model `dola-seedream-5-0-flash-260915` (region ap-southeast-1), $0.018 an image.
The key is `ARK_API_KEY` in the operator's shell (ask John; never in this folder; if it is not set, say so and
stop); `ARK_MODEL` may name an endpoint id
(`ep-...`) instead of the model. Write each prompt to a file under `inbox/images/` (for example
`<memo_id>-<gift_index>.txt`) and run
`node scripts/image-generate.mjs --prompt-file inbox/images/<memo_id>-<gift_index>.txt --out inbox/images/<memo_id>-<gift_index>.jpg`.
It makes one 3:2 JPEG (1872 x 1248) with no watermark (the API adds an "AI-generated" mark unless told not to) and
prints the file's path; upload that file with `node scripts/memo-image.mjs`. Put the words of a card in "double quotes" in the
prompt, as the BytePlus prompt guide says. Run up to 6 at once. The model takes no seed or negative prompt: say what
to leave out in the prompt itself. If it answers `ModelNotOpen`, the model is not activated in the ModelArk console;
`AuthenticationError`, the key is missing or wrong; `QuotaExceeded`, `SetLimitExceeded` or `AccountOverdueError`, the
account is out of quota or balance: stop the pictures, say how many are left and why. A
`...SensitiveContentDetected` answer is a refused picture (not billed): reword the prompt once, then skip that
picture and report it. Say in the report how many pictures were made.

**Higgsfield:** load its tools with ToolSearch ("higgsfield"); their names start with `mcp__claude_ai_Higgsfield`.
If none load, say: connect Higgsfield in claude.ai, then start a new Claude Code session, and stop. Use the model
the operator chose (Seedream 4.5, `seedream_v4_5`, unless they said otherwise; never fall back to another model
without asking), aspect ratio `3:2`, one image per prompt. The plan's unlimited models are unlimited on the Higgsfield
website only, so the connector pays with credits: send `use_unlim: false` (Seedream 4.5 is 1 credit an image). Send
up to 12 pictures at once with `generate_image_batch`, wait for them with `jobs_wait`, and send the next 12. If
credits run out, stop the pictures and say how many are left to make. Say in the report how many credits were used.

**Figma:** call `mcp__figma__create_session` with that file key once, then `mcp__figma__generate_image` with the
prompt, `width: 1536`, `height: 1024` and that file key. It places the image in the file and returns `image.url`.
Each call uses Figma AI credits: say so in the report. If it answers that credits are used up, stop the pictures and
say when they reset.

**Never open what was generated.** With any generator, the picture is uploaded without being read, viewed or
reviewed by a session or helper; the prompts are tested. It is looked at or remade only when the operator asks.

Whatever the generator, the result goes to Telltale the same way: a public https link with `set_memo_image`, or a
file saved under `inbox/images/` and uploaded with `node scripts/memo-image.mjs --memo <memo_id> --gift <n> --file <path>`.

Related: [Gift images](gift-images.md)
