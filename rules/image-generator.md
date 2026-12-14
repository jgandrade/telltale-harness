---
id: image-generator
type: rule
status: settled
summary: Which image generator a picture run uses (.telltale/image-generator.txt) and how to call each one.
tags: [images]
updated: 2026-12-11
---

# Image generator

Answers: *which generator makes the pictures, and how is each one called?*

The operator chooses the generator once, and that choice decides every picture run. It is kept in
`.telltale/image-generator.txt` (one line, e.g. `Higgsfield, Seedream 4.5`; that folder is the operator's own
and is not part of the vault). Every picture run reads that file and uses it without asking. Only when the file
does not exist does the run ask once, with the choices below (the first is the suggestion), and create the file with
the answer. To switch, the operator says so (then rewrite that file) or edits it. Never write the choice into this
note or any other vault note.

1. **Higgsfield, Seedream 4.5** (suggested), through the user's claude.ai Higgsfield connector.
2. **Figma** (`mcp__figma__generate_image`), file key `FsxkmPVRogp9IYLofnLfBm`.
3. **OpenAI (gpt-image)**, only if this session has a tool for it.
4. **No pictures**: memos work without them; picture runs then end at once.

An answer naming another generator or model counts too: use it as asked.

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

Whatever the generator, the result goes to Telltale the same way: a public https link with `set_memo_image`, or a
file saved under `inbox/images/` and uploaded with `node scripts/memo-image.mjs --memo <memo_id> --gift <n> --file <path>`.

Related: [Gift images](gift-images.md)
