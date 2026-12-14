---
name: defuddle
description: Extract clean Markdown from HTML pages with Defuddle CLI.
---

# Defuddle

## In this repo — read first

Vendored from [kepano/obsidian-skills](https://github.com/kepano/obsidian-skills) (MIT, `LICENSE`
beside this file), as the nledaily knowledge vault uses them. For **reading** a web page's text: a company's site, a
person's own page, a press release, while researching a lead or looking for a missing email or website. What you
read is a fact only once it is saved with its URL through Telltale `save_facts`. Output goes to the scratchpad,
never into the vault. Never use it on linkedin.com (research agents never fetch LinkedIn).

Use Defuddle CLI to extract clean readable content from web pages. Prefer over WebFetch for standard web pages — it removes navigation, ads, and clutter, reducing token usage.

If not installed: `npm install -g defuddle`

## Usage

Always use `--md` for markdown output:

```bash
defuddle parse <url> --md
```

Save to file:

```bash
defuddle parse <url> --md -o content.md
```

Extract specific metadata:

```bash
defuddle parse <url> -p title
defuddle parse <url> -p description
defuddle parse <url> -p domain
```

## Output formats

| Flag | Format |
|------|--------|
| `--md` | Markdown (default choice) |
| `--json` | JSON with both HTML and markdown |
| (none) | HTML |
| `-p <name>` | Specific metadata property |
