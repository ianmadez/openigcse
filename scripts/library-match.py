"""Stage B step 2: rank library passages for every syllabus objective (local, no AI, no network).

    python scripts/library-match.py 0478           # writes raw-library/_index/matches/0478.json
    python scripts/library-match.py 0478 --show 5  # also prints the first 5 objectives' picks

For each objective in curriculum-packages/<code>-*/objectives.json it runs a BM25 search over the subject's pages in
raw-library/_index/library.db, boosts main and IGCSE-specific books, groups neighbouring pages of one book into a
passage (at most 4 pages), and keeps the best passages. These are candidates: a session confirms them before upload.
"""
import json, re, sqlite3, sys
from collections import defaultdict
from pathlib import Path

REPO = Path(__file__).resolve().parent.parent
DB = REPO / "raw-library" / "_index" / "library.db"
OUT = REPO / "raw-library" / "_index" / "matches"

KEEP = 5            # read passages per objective
KEEP_PRACTICE = 3   # practice passages (exercises, end-of-chapter questions, workbooks) per objective
CANDIDATE_PAGES = 60
MAX_SPAN = 4
CATEGORY_WEIGHT = {"textbooks": 1.0, "notes": 0.95, "workbooks": 0.7, "guides": 0.5, "other": 0.5}

STOP = set("""a an and are as at be by can for from how in into is it its of on or that the their this to using use
used what when where which why with within your including include includes e.g eg i.e ie etc such other different
between both each one two three more most than then these those also only between its they them about""".split())
COMMAND = set("""understand describe explain state define identify name outline suggest compare contrast calculate
determine evaluate discuss analyse analyze assess justify predict sketch draw plot show interpret summarise give
investigate examine develop argue demonstrate classify list measure recall know""".split())

def terms(*texts):
    words = []
    for text in texts:
        for w in re.findall(r"[A-Za-z][A-Za-z0-9'-]{2,}", text or ""):
            w = w.lower().strip("'-")
            if w not in STOP and w not in COMMAND and w not in words:
                words.append(w)
    return words

def is_practice(head, text, category):
    """Exercise pages: practice headings, workbooks and guides, or pages dense with numbered sub-questions."""
    if category in ("workbooks", "guides", "papers"):
        return True
    if re.search(r"exercise|question|review|practice|check your|test yourself|end of (chapter|unit)|activity|worked", head):
        return True
    text = text or ""
    markers = len(re.findall(r"(?m)^\s*(?:\(?[a-h]\)|\d{1,2}[.)]|Q\d)\s", text)) + text.count("?")
    return markers >= 8 and markers * 120 > len(text)

def topic_names(package_dir):
    names = {}
    def walk(nodes):
        for node in nodes:
            names[node["topic_code"]] = node["name"]
            walk(node.get("subtopics", []))
    walk(json.load(open(package_dir / "topics.json", encoding="utf-8")))
    return names

def main():
    code = sys.argv[1]
    show = int(sys.argv[sys.argv.index("--show") + 1]) if "--show" in sys.argv else 0
    package = next(REPO.glob(f"curriculum-packages/{code}-*"))
    objectives = json.load(open(package / "objectives.json", encoding="utf-8"))
    topics = topic_names(package)

    con = sqlite3.connect(DB)
    books = {r[0]: {"file": r[1], "title": r[2], "category": r[3], "main": r[4], "open": r[5], "pages": r[6]}
             for r in con.execute("select sha256, file, title, category, main, open_licence, pages from books where code = ?", (code,))}
    if not books:
        sys.exit(f"no indexed books for {code}; run scripts/library-index.py {code}")

    results = []
    for obj in objectives:
        topic = topics.get(obj["topic_code"], "")
        main_terms = terms(obj["objective_text"], obj.get("supplement_text"))
        context = [t for t in terms(topic) if t not in main_terms]
        query_terms = main_terms + context
        if not query_terms:
            results.append({**obj, "topic": topic, "passages": []})
            continue
        query = " OR ".join(f'"{t}"' for t in query_terms)
        rows = con.execute(
            """select p.sha256, p.page, p.heading, bm25(pages_fts, 4.0, 1.0) as score,
                      snippet(pages_fts, 1, '[', ']', ' ... ', 40), p.text
                 from pages_fts join pages p on p.id = pages_fts.rowid
                where pages_fts match ? and p.code = ?
                order by score limit ?""",
            (query, code, CANDIDATE_PAGES),
        ).fetchall()

        # bm25 is negative (lower is better); turn it into a positive relevance and weight the book.
        by_book = defaultdict(list)
        for sha, page, heading, score, snip, text in rows:
            b = books[sha]
            weight = CATEGORY_WEIGHT.get(b["category"], 0.5) * (1.35 if b["main"] else 1.0) * (0.8 if b["open"] else 1.0)
            # Pages whose heading names the topic or objective words are strong evidence.
            head = (heading or "").lower()
            if any(t in head for t in main_terms[:4]):
                weight *= 1.25
            # Glossaries, indexes and contents pages are keyword-dense but neither teach nor practise.
            if re.search(r"glossary|index|contents|bibliography|references|answers to", head):
                weight *= 0.3
            kind = "practice" if is_practice(head, text, b["category"]) else "read"
            by_book[(sha, kind)].append((page, -score * weight, heading, snip))

        passages = []
        for (sha, kind), hits in by_book.items():
            hits.sort()
            group = [hits[0]]
            for hit in hits[1:]:
                if hit[0] - group[-1][0] <= 1 and hit[0] - group[0][0] < MAX_SPAN:
                    group.append(hit)
                else:
                    passages.append((sha, kind, group)); group = [hit]
            passages.append((sha, kind, group))

        ranked = sorted(
            ({"book": books[sha]["title"], "file": books[sha]["file"], "sha256": sha,
              "category": books[sha]["category"], "main": bool(books[sha]["main"]),
              "kind": kind, "page_start": g[0][0], "page_end": g[-1][0],
              "heading": max(g, key=lambda h: h[1])[2],
              "score": round(sum(h[1] for h in g) / (1 + 0.15 * (len(g) - 1)), 3),
              "snippet": max(g, key=lambda h: h[1])[3]}
             for sha, kind, g in passages),
            key=lambda p: -p["score"],
        )
        # At most two passages from one book, so the learner sees more than one voice.
        picked = []
        for kind, keep in (("read", KEEP), ("practice", KEEP_PRACTICE)):
            per_book, chosen = defaultdict(int), []
            for p in ranked:
                if p["kind"] == kind and per_book[p["sha256"]] < 2:
                    chosen.append(p); per_book[p["sha256"]] += 1
                if len(chosen) == keep:
                    break
            picked += chosen
        for p in picked:
            pages = con.execute(
                "select page, text from pages where sha256 = ? and page between ? and ? order by page",
                (p["sha256"], p["page_start"], p["page_end"]),
            ).fetchall()
            p["text"] = "\n\n".join(f"[p{n}]\n{t}" for n, t in pages)[:12000]
            p["status"] = "suggested"
        results.append({"objective_code": obj["objective_code"], "topic": topic,
                        "objective_text": obj["objective_text"], "passages": picked})

    OUT.mkdir(parents=True, exist_ok=True)
    json.dump({"code": code, "package": package.name, "objectives": results},
              open(OUT / f"{code}.json", "w", encoding="utf-8"), indent=1, ensure_ascii=False)
    empty = sum(1 for r in results if not r["passages"])
    print(f"{code}: {len(results)} objectives, {empty} without a passage -> {OUT / (code + '.json')}")
    for r in results[:show]:
        print(f"\n{r['objective_code']} {r['objective_text'][:90]}")
        for p in r["passages"][:3]:
            print(f"   {p['score']:7.2f} {p['book'][:38]:38} p{p['page_start']}-{p['page_end']} | {(p['heading'] or '')[-50:]}")

if __name__ == "__main__":
    main()
