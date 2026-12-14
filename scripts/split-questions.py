"""Feature 3: split past-paper PDFs into single questions, render each as images, and link it to objectives.

    python scripts/split-questions.py 0580

For every file in raw-library/<code>/papers/: finds question numbers standing alone at the left margin, cuts each
question from its number to the next (carrying on across pages without a new number), totals its [n] marks, reads the
paper reference (e.g. 0580/21/O/N/11) and the PDF bookmark topic, renders the question regions as WebP, and ranks the
subject's objectives against the question text (BM25, within the bookmarked topic when one maps). Writes
raw-library/_index/questions/<code>.json and images under raw-library/_index/questions/<code>/. Upload with
`pnpm questions:upload --subject=<code>`.
"""
import hashlib, io, json, re, sqlite3, sys
from pathlib import Path

import fitz
from PIL import Image

REPO = Path(__file__).resolve().parent.parent
LIB = REPO / "raw-library"
OUT = LIB / "_index" / "questions"
WIDTH = 900

STOP = set("""examiner examiner's ucles the and for with that this from what which when where how why are was were has have had its into onto your
you they them then than there their these those each other also only work out find show give write answer complete
calculate diagram shows table figure following below above given using use value values correct""".split())

def words(text):
    return [w for w in re.findall(r"[a-z][a-z'-]{2,}", (text or "").lower()) if w not in STOP]

def question_starts(page):
    """(y, number) for lines that are just a question number at the left margin."""
    starts = []
    for block in page.get_text("dict")["blocks"]:
        for line in block.get("lines", []):
            text = "".join(span["text"] for span in line["spans"]).strip()
            x, y = line["bbox"][0], line["bbox"][1]
            if re.fullmatch(r"\d{1,2}", text) and x < 62 and 40 < y < page.rect.height - 70:
                starts.append((y, int(text)))
    return sorted(starts)

def topic_by_page(doc):
    toc = [(lvl, title, page) for lvl, title, page in doc.get_toc() if page > 0]
    out, current = {}, ""
    marks = sorted((p, t) for lvl, t, p in toc if lvl >= 2)
    for n in range(1, doc.page_count + 1):
        while marks and marks[0][0] <= n:
            current = marks.pop(0)[1]
        out[n] = current
    return out

TOPIC_HINTS = {  # bookmark name fragment -> syllabus topic codes (0580 2028-2030: 1 number ... 9 statistics)
    "number": ["1"], "algebra": ["2"], "functions": ["2"], "graph": ["2"], "coordinate": ["3"], "geometry": ["4"],
    "mensuration": ["5"], "trigon": ["6"], "bearing": ["6"], "transformation": ["7"], "vector": ["7"],
    "probab": ["8"], "statist": ["9"],
}

def main():
    code = sys.argv[1]
    package = next(REPO.glob(f"curriculum-packages/{code}-*"))
    objectives = json.load(open(package / "objectives.json", encoding="utf-8"))

    # Objective index for ranking.
    con = sqlite3.connect(":memory:")
    con.execute("create virtual table o using fts5(code unindexed, topic unindexed, text, tokenize='porter unicode61')")
    con.executemany("insert into o values (?,?,?)",
                    [(o["objective_code"], o["topic_code"].split(".")[0], f"{o['objective_text']} {o.get('supplement_text') or ''}") for o in objectives])

    manifest = {e["file"]: e for e in json.load(open(LIB / "manifest.json", encoding="utf-8"))["files"]}
    questions = []
    images_dir = OUT / code
    images_dir.mkdir(parents=True, exist_ok=True)

    for path in sorted((LIB / code / "papers").glob("*.pdf")):
        rel = path.relative_to(LIB).as_posix()
        sha = manifest[rel]["sha256"]
        doc = fitz.open(path)
        topics = topic_by_page(doc)
        current = None
        for index, page in enumerate(doc, start=1):
            text_all = page.get_text("text")
            ref = re.search(r"\b\d{4}/\d{2}/[A-Z]/[A-Z]/\d{2}\b", text_all)
            starts = question_starts(page)
            bottom = page.rect.height - 60
            cuts = [(y, n) for y, n in starts]
            # Region above the first number continues the previous question.
            if current and (not cuts or cuts[0][0] > 120):
                current["regions"].append((index, 40, cuts[0][0] - 4 if cuts else bottom))
            for i, (y, number) in enumerate(cuts):
                if current:
                    questions.append(current)
                end = cuts[i + 1][0] - 4 if i + 1 < len(cuts) else bottom
                current = {"file": rel, "sha256": sha, "book": manifest[rel].get("title"), "number": number,
                           "ref": ref.group(0) if ref else None, "topic": topics.get(index, ""), "regions": [(index, y - 6, end)]}
        if current:
            questions.append(current)
            current = None

        # Text, marks, images, objective links.
        for q in [q for q in questions if q["file"] == rel]:
            text = "\n".join(doc[p - 1].get_text("text", clip=fitz.Rect(0, y0, doc[p - 1].rect.width, y1)) for p, y0, y1 in q["regions"])
            q["text"] = re.sub(r"[ \t]+", " ", text).strip()[:4000]
            q["marks"] = sum(int(m) for m in re.findall(r"\[(\d{1,2})\]", text)) or None
            qid = hashlib.sha1(f"{sha}:{q['regions'][0]}".encode()).hexdigest()[:16]
            q["id"] = qid
            q["images"] = []
            for n, (p, y0, y1) in enumerate(q["regions"]):
                if y1 - y0 < 30:
                    continue
                pg = doc[p - 1]
                zoom = WIDTH / pg.rect.width
                pix = pg.get_pixmap(matrix=fitz.Matrix(zoom, zoom), clip=fitz.Rect(0, max(0, y0), pg.rect.width, min(pg.rect.height, y1)), alpha=False)
                target = images_dir / f"{qid}-{n}.webp"
                if not target.exists():
                    buf = io.BytesIO()
                    Image.frombytes("RGB", (pix.width, pix.height), pix.samples).save(buf, "WEBP", quality=55, method=6)
                    target.write_bytes(buf.getvalue())
                q["images"].append(target.name)
            terms = list(dict.fromkeys(words(q["text"])))[:30]
            allowed = sorted({c for frag, cs in TOPIC_HINTS.items() if frag in q["topic"].lower() for c in cs})
            q["objectives"] = []
            if terms:
                rows = con.execute(
                    "select code, topic, bm25(o) from o where o match ? order by bm25(o) limit 60",
                    (" OR ".join(f'"{t}"' for t in terms),),
                ).fetchall()
                ranked = [r for r in rows if not allowed or r[1] in allowed] or rows
                if ranked:
                    best = ranked[0][2]
                    q["objectives"] = [r[0] for r in ranked[:2] if r[2] <= best * 0.6] or [ranked[0][0]]
        doc.close()

    for q in questions:
        q["regions"] = [list(r) for r in q["regions"]]
    usable = [q for q in questions if q.get("images") and q.get("objectives")]
    (OUT / f"{code}.json").write_text(json.dumps({"code": code, "questions": usable}, indent=1, ensure_ascii=False), encoding="utf-8")
    linked = len({o for q in usable for o in q["objectives"]})
    print(f"{code}: {len(questions)} questions found, {len(usable)} usable, linked to {linked} objectives")

if __name__ == "__main__":
    main()
