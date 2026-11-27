"""Turn one book PDF into markdown plus images.

    python convert.py --pdf BOOK.pdf --out DIR [--glyphs MAP.json] [--page-dpi 110] [--no-pages]

DIR gets:
  book.md         every page, each introduced by `<!-- page N -->` (N is the PDF page, as a viewer shows it)
  images/         figures, drawings and typeset equations cut out of the pages, linked from book.md
  pages/          one picture of every whole page, for checking a number against print
  convert.json    source hash, converter version and counts

Run through `zeericks1 books convert`, which supplies pymupdf4llm through uv. Safe to rerun: finished
page batches are kept in DIR/parts and reused while the source file and converter are unchanged.
"""

import argparse
import hashlib
import importlib.metadata
import json
import os
import re
import sys
from pathlib import Path

import pymupdf
import pymupdf4llm

CONVERTER = "zr1-convert/1"
BATCH = 20

# Some typesetting systems store accented letters as letter + a separate diaeresis ("Fu¨r").
UMLAUTS = {"a¨": "ä", "o¨": "ö", "u¨": "ü", "A¨": "Ä", "O¨": "Ö", "U¨": "Ü"}


def sha256_file(path):
    h = hashlib.sha256()
    with open(path, "rb") as f:
        for block in iter(lambda: f.read(1 << 20), b""):
            h.update(block)
    return h.hexdigest()


def repair(text, glyphs):
    if text.count("¨") >= 1:
        for bad, good in UMLAUTS.items():
            text = text.replace(bad, good)
    for bad, good in glyphs.items():
        text = text.replace(bad, good)
    return text


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--pdf", required=True)
    ap.add_argument("--out", required=True)
    ap.add_argument("--glyphs", help="JSON file mapping mis-encoded strings to the printed ones")
    ap.add_argument("--page-dpi", type=int, default=110)
    ap.add_argument("--no-pages", action="store_true")
    args = ap.parse_args()

    pdf = Path(args.pdf).resolve()
    out = Path(args.out).resolve()
    glyphs = json.loads(Path(args.glyphs).read_text(encoding="utf-8")) if args.glyphs else {}
    source_sha = sha256_file(pdf)
    version = importlib.metadata.version("pymupdf4llm")
    stamp = {"converter": CONVERTER, "pymupdf4llm": version, "source_sha256": source_sha, "page_dpi": args.page_dpi}

    for d in ("images", "pages", "parts"):
        (out / d).mkdir(parents=True, exist_ok=True)
    stamp_file = out / "parts" / "stamp.json"
    if stamp_file.exists() and json.loads(stamp_file.read_text()) != stamp:
        for d in ("images", "pages", "parts"):
            for f in (out / d).iterdir():
                f.unlink()
    stamp_file.write_text(json.dumps(stamp))

    # Opened from bytes under a short name so image files are not named after a long book title.
    doc = pymupdf.open(stream=pdf.read_bytes(), filetype="pdf")
    total = doc.page_count
    os.chdir(out)  # image links in the markdown come out relative: images/...

    failed = []
    for start in range(0, total, BATCH):
        numbers = list(range(start, min(start + BATCH, total)))
        part = out / "parts" / f"{start:05d}.md"
        if part.exists():
            continue
        pieces = []
        for n in numbers:
            try:
                text = pymupdf4llm.to_markdown(
                    doc, pages=[n], use_ocr=False, write_images=True, image_path="images",
                    filename="p", dpi=130, show_progress=False,
                )
            except Exception as e:  # one broken page must not lose the book
                failed.append({"page": n + 1, "error": str(e)[:200]})
                text = doc[n].get_text()
            pieces.append(f"<!-- page {n + 1} -->\n\n{text.strip()}\n")
            if not args.no_pages:
                png = out / "pages" / f"p{n + 1:04d}.jpg"
                if not png.exists():
                    doc[n].get_pixmap(dpi=args.page_dpi).save(str(png), jpg_quality=75)
        tmp = part.with_suffix(".tmp")
        tmp.write_text("\n".join(pieces), encoding="utf-8")
        os.replace(tmp, part)
        print(f"pages {numbers[-1] + 1}/{total}", flush=True)

    body = "\n".join(p.read_text(encoding="utf-8") for p in sorted((out / "parts").glob("*.md")))
    body = repair(body, glyphs)
    body = re.sub(r"[ \t]+\n", "\n", body)
    (out / "book.md").write_text(body, encoding="utf-8", newline="\n")
    info = {
        **stamp,
        "pages": total,
        "images": sum(1 for _ in (out / "images").iterdir()),
        "page_pictures": sum(1 for _ in (out / "pages").iterdir()),
        "characters": len(body),
        "glyph_repairs": glyphs,
        "failed_pages": failed,
        "toc": [{"level": l, "title": t, "page": p} for l, t, p in doc.get_toc()],
    }
    (out / "convert.json").write_text(json.dumps(info, ensure_ascii=False, indent=1), encoding="utf-8")
    print(json.dumps({k: info[k] for k in ("pages", "images", "page_pictures", "characters")}), flush=True)


if __name__ == "__main__":
    sys.exit(main())
