---
name: ingest
description: Import lead files from inbox/ into Telltale. Use when the user types /ingest or says to import a lead file.
argument-hint: "[file name in inbox/] [offer id]"
disable-model-invocation: true
---

Arguments: `$ARGUMENTS` (optional file name, optional offer id).

Offer: use the offer id from the arguments if one was given. Otherwise call Telltale `list_offers`; if it
returns one offer, use its id, and if it returns several, show them and ask which one. Reach Telltale's data only
through the Telltale tools (and `scripts/lead-file.mjs` to read lead files). Never query a database
or look for ids anywhere else. If a tool is missing or fails, stop and report it.

1. List the files directly in `inbox/` (skip `inbox/_imported/` and `.gitkeep`). If a file name was given, use only it.
   Supported types: `.csv` and `.tsv`. For an `.xlsx`, ask the user to save it as CSV. Tell the user about any other
   file and leave it.
2. For each file, run `node scripts/lead-file.mjs peek inbox/<file>`. It prints the columns, the row count and
   3 sample rows. It sends nothing anywhere.
3. Call Telltale `list_fields` with the offer id. Note every `lead` field's `source_key` (for example `icp`,
   `city`, `linkedIn`).
4. Propose a column map as JSON:
   - `email`: the column that holds the email, and `linkedin_url`: the column with the LinkedIn profile link. We
     keep only leads with both, so `linkedin_url` is required: if the file has no such column, say so and stop. A row
     without an email is still imported, so `/research` can look it up (it is removed if none is found).
   - `first_name`, `last_name`, `company_name`, `website`: the matching columns, if present.
   - `attributes`: rename columns so they land on existing source keys, for example `{"LinkedIn URL": "linkedIn"}`.
     Only attributes the campaign has a lead field for are kept (Telltale `list_fields`: `source_key` of each
     `lead` field). Other columns are dropped and listed in `dropped_columns`. To keep a column, ask the user,
     then add a lead field for it (Telltale `save_field`, kind `lead`) before importing.
   Every lead comes in through a folder. By default the file makes its own folder, named after the file (importing
   the same file again finds that folder). If the user named a folder, find it with Telltale `list_folders`: only a
   `file` folder (or Hand-picked) can take a file; a filter folder holds only its filter's runs.
   **The split.** Ask in the same message who gets a memo, with your suggestion first: "Memo only (everyone gets a
   memo), No memo only (only the email lines), 50/50, or your own percents?" Suggest Memo only unless the campaign
   is a memo vs no-memo test (then 50/50). Each person is dealt at random on their own. For an existing folder, say
   its split (Telltale `list_groups`) and change it only if the user asks.
   Show the map, the offer, the folder, the split and the row count, and ask the user to confirm or correct it. Do
   not import before a yes.
5. Run `node scripts/lead-file.mjs chunk inbox/<file>`. It prints `file_name`, `sha256`, `chunk_total` and
   `chunks_dir`, and writes one JSON array of rows per chunk (100 rows each) to `chunks_dir/<index>.json`.
   For each chunk in order (0 to `chunk_total` - 1): read `chunks_dir/<index>.json` and call Telltale `import_leads`
   with `{ offer_id, file_name, sha256, chunk_index, chunk_total, column_map, rows }` (and `folder_id` when the user
   chose a folder), where `rows` is that array
   exactly as written. If a call says the column map does not fit the file, fix the map and start again at chunk 0.
   Never change, add or drop a row, with one exception: leave out rows with an empty LinkedIn URL, and report how
   many were left out.
6. Add up the calls and report the folder they went into (`folder_id`), `dropped_columns` if any, then new, existing and invalid counts and the first invalid
   rows. A repeated chunk or file is a no-op; that is fine. Then delete `chunks_dir`.
   **Set the split** the user chose, unless it is Memo only (every new folder starts that way): Telltale
   `save_groups` with `{ "folder_id", "preset" }` (`no_memo_only`, `split_50_50`) or `{ "folder_id", "groups": [{
   "name", "mode": "memo" | "no_memo", "percent" }] }` for custom percents (they total 100), and a new
   `idempotency_key` (8 to 100 letters, digits, `-`, `_`, `:`; send the same one on a retry). The new people are not
   researched yet, so all of them are dealt. Report how many went to each group.
7. Move the file: `mv "inbox/<file>" inbox/_imported/`.

Never edit a lead file. Never paste lead rows into chat beyond the 3 sample rows.
