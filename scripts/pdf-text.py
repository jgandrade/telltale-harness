"""Prints a PDF's text, page by page, with its link targets (e.g. a proposal's calendar link).

    uv run --with pypdf python scripts/pdf-text.py <file.pdf> [--links]

Used to read proposals and briefs (reference/danilo-v16-proposal.pdf is Danilo's v16 proposal). It only reads.
"""

import sys

from pypdf import PdfReader


def main() -> None:
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    if len(args) != 1:
        sys.exit("Usage: uv run --with pypdf python scripts/pdf-text.py <file.pdf> [--links]")
    reader = PdfReader(args[0])
    sys.stdout.reconfigure(encoding="utf-8")
    for n, page in enumerate(reader.pages, start=1):
        print(f"\n===== page {n} =====")
        print(page.extract_text() or "")
        if "--links" in sys.argv:
            for annot in page.get("/Annots") or []:
                uri = (annot.get_object().get("/A") or {}).get("/URI")
                if uri:
                    print(f"[link] {uri}")


if __name__ == "__main__":
    main()
