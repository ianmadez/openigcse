"""Stage B step 1: extract every library PDF page by page into a local SQLite full-text index.

    python scripts/library-index.py              # every subject in raw-library/manifest.json
    python scripts/library-index.py 0478 0610    # only these codes
    python scripts/library-index.py --ocr        # OCR the scanned books (needs Tesseract)

Writes raw-library/_index/library.db (gitignored with raw-library/). A book is re-extracted only when its SHA-256
is not yet in the index, so re-runs are cheap. Samples and non-PDF files are skipped. Needs PyMuPDF (fitz).
"""
import json, re, sqlite3, sys, time
from pathlib import Path

import fitz  # PyMuPDF

ROOT = Path(__file__).resolve().parent.parent / "raw-library"
DB = ROOT / "_index" / "library.db"

SCHEMA = """
create table if not exists books (
  sha256 text primary key, code text, file text, title text, category text,
  main integer, open_licence integer, current_edition integer, pages integer, indexed_at text
);
create table if not exists pages (
  id integer primary key, sha256 text, code text, page integer, heading text, text text
);
create index if not exists pages_book on pages (sha256, page);
create virtual table if not exists pages_fts using fts5(
  heading, text, content='pages', content_rowid='id', tokenize='porter unicode61'
);
"""

def clean(text: str) -> str:
    text = text.replace("­", "").replace("ﬁ", "fi").replace("ﬂ", "fl")
    text = re.sub(r"-\n(\w)", r"\1", text)          # re-join hyphenated line breaks
    text = re.sub(r"[ \t]+", " ", text)
    text = re.sub(r"\n{3,}", "\n\n", text)
    return text.strip()

def headings_by_page(doc) -> dict[int, str]:
    """Most specific table-of-contents entry in force on each page (1-based)."""
    toc = [(lvl, title.strip(), page) for lvl, title, page in doc.get_toc(simple=True) if page > 0]
    out, stack = {}, {}
    toc.sort(key=lambda t: t[2])
    i = 0
    for p in range(1, doc.page_count + 1):
        while i < len(toc) and toc[i][2] <= p:
            lvl, title, _ = toc[i]
            stack = {k: v for k, v in stack.items() if k < lvl}
            stack[lvl] = title
            i += 1
        out[p] = " > ".join(stack[k] for k in sorted(stack))[-300:]
    return out

def tessdata():
    import os, shutil
    for base in (os.environ.get("TESSDATA_PREFIX"), r"C:\Program Files\Tesseract-OCR\tessdata",
                 str(Path(shutil.which("tesseract") or "x").parent / "tessdata")):
        if base and Path(base, "eng.traineddata").exists():
            return base
    return None

def ocr_book(args):
    """OCR one scanned book (runs in a worker process). Returns rows for the pages table."""
    sha, code, file = args
    doc = fitz.open(ROOT / file)
    heads = headings_by_page(doc)
    rows = []
    for index, page in enumerate(doc, start=1):
        try:
            tp = page.get_textpage_ocr(language="eng", dpi=200, full=True, tessdata=tessdata())
            text = clean(page.get_text("text", textpage=tp))
        except Exception:
            text = ""
        if len(text) >= 40:
            rows.append((sha, code, index, heads.get(index, ""), text))
    doc.close()
    return sha, file, rows

def run_ocr(con, codes):
    """Books with text on fewer than half their pages are scans: re-extract them with Tesseract."""
    from concurrent.futures import ProcessPoolExecutor
    if not tessdata():
        sys.exit("Tesseract not found. Install it (winget install -e --id UB-Mannheim.TesseractOCR) and re-run with --ocr.")
    scans = con.execute(
        """select b.sha256, b.code, b.file from books b
             left join (select sha256, count(*) n from pages group by sha256) p on p.sha256 = b.sha256
            where coalesce(p.n, 0) < b.pages * 0.5""").fetchall()
    scans = [s for s in scans if not codes or s[1] in codes]
    print(f"{len(scans)} scanned books to OCR")
    with ProcessPoolExecutor() as pool:
        for sha, file, rows in pool.map(ocr_book, scans):
            with con:
                con.execute("delete from pages where sha256 = ?", (sha,))
                con.executemany("insert into pages (sha256, code, page, heading, text) values (?,?,?,?,?)", rows)
            print(f"  OCR {len(rows):5} pages  {file}")
    con.execute("insert into pages_fts(pages_fts) values ('rebuild')")
    con.commit()

def main():
    codes = {a for a in sys.argv[1:] if not a.startswith("--")}
    if "--ocr" in sys.argv:
        con = sqlite3.connect(DB)
        run_ocr(con, codes)
        return
    manifest = json.load(open(ROOT / "manifest.json", encoding="utf-8"))
    DB.parent.mkdir(exist_ok=True)
    con = sqlite3.connect(DB)
    con.executescript(SCHEMA)
    have = {row[0] for row in con.execute("select sha256 from books")}

    todo = [f for f in manifest["files"]
            if f["format"] == "pdf" and not f.get("sample") and (not codes or f["code"] in codes)
            and f["sha256"] not in have]
    print(f"{len(todo)} books to index")
    for f in todo:
        started = time.time()
        try:
            doc = fitz.open(ROOT / f["file"])
        except Exception as error:
            print(f"  skip {f['file']}: {error}")
            continue
        heads = headings_by_page(doc)
        rows = []
        for index, page in enumerate(doc, start=1):
            try:
                text = clean(page.get_text("text"))
            except Exception:
                text = ""
            if len(text) < 40:
                continue
            rows.append((f["sha256"], f["code"], index, heads.get(index, ""), text))
        with con:
            cur = con.executemany("insert into pages (sha256, code, page, heading, text) values (?,?,?,?,?)", rows)
            con.execute(
                "insert or replace into books values (?,?,?,?,?,?,?,?,?,datetime('now'))",
                (f["sha256"], f["code"], f["file"], f.get("title"), f["category"], int(bool(f.get("main"))),
                 int(bool(f.get("open_licence"))), int(f.get("current_edition", True) is not False), doc.page_count),
            )
        print(f"  {f['code']} {f['category']:9} {doc.page_count:5}p -> {len(rows):5} text pages "
              f"{time.time() - started:5.1f}s  {f.get('title', '')[:60]}")
        doc.close()

    con.execute("insert into pages_fts(pages_fts) values ('rebuild')")
    con.commit()
    books, pages = con.execute("select count(*), sum(pages) from books").fetchone()
    print(f"index: {books} books, {con.execute('select count(*) from pages').fetchone()[0]} text pages")

if __name__ == "__main__":
    main()
