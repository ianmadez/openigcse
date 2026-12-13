"""Unzip, de-junk, de-duplicate, sort and catalogue raw-library/. Run with cwd = raw-library."""
import hashlib, json, os, re, shutil, sys, zipfile
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(".").resolve()
ZIPS = ROOT / "_zips"
CATS = ["textbooks", "workbooks", "notes", "papers", "guides", "other"]
DRY = "--dry" in sys.argv

old = json.load(open(ROOT / "manifest.json", encoding="utf-8"))
open_by_hash = {f["sha256"]: f for f in old.get("files", [])}

def sha(p):
    h = hashlib.sha256()
    with open(p, "rb") as f:
        for b in iter(lambda: f.read(1 << 20), b""):
            h.update(b)
    return h.hexdigest()

def clean(name):
    name = name.replace("�", "").replace("�", "")
    name = re.sub(r'[<>:"|?*]', "", name).strip()
    return name or "unnamed"

def classify(rel, name):
    s = (rel + "/" + name).lower()
    n = name.lower()
    if re.search(r"(_|\b)(qp|ms|er|gt|in|ci|pre)_?\d*\.pdf$", n) or re.search(r"_[smw]\d\d_", n) \
       or re.search(r"specimen|past ?paper|mark ?scheme|examiner.?s? report|practice.?papers?|classified", s):
        return "papers"
    if re.search(r"candidate.?response|exemplar|exam.?techniq|examiners?_?tips|learner.?guide|command words|hardest_questions", s):
        return "guides"
    if re.search(r"workbook|practice book", s):
        return "workbooks"
    if re.search(r"teacher.?s? resource", s):
        return "other"
    if re.search(r"coursebook|student.?s book|textbook|z-lib|pdfdrive|\bedition\b|essential .* for cambridge", n) \
       or "/books/" in "/" + s.replace("\\", "/") + "/":
        if re.search(r"revision guide|study guide|instant revision", n):
            return "notes"
        return "textbooks"
    if re.search(r"notes?|znotes|revision|summar|glossary|formula|case.?stud|booklet|theory|practical|cheat|caie-igcse|cie-igcse", s):
        return "notes"
    return "other"

def hints(name):
    n = name.lower()
    h = {}
    m = re.search(r"(\d+)(st|nd|rd|th) edition|edition (\d+)", n)
    if m: h["edition"] = m.group(1) or m.group(3)
    if "second edition" in n: h["edition"] = "2"
    if "third edition" in n: h["edition"] = "3"
    years = re.findall(r"20[0-3]\d", n)
    if years: h["years"] = sorted(set(years))
    if "edexcel" in n: h["board"] = "Edexcel (not Cambridge)"
    codes = re.findall(r"\b0\d{3}\b", n)
    if codes: h["codes_in_name"] = sorted(set(codes))
    return h

def pdf_ok(p):
    try:
        size = p.stat().st_size
        with open(p, "rb") as f:
            head = f.read(5)
            f.seek(max(0, size - 2048)); tail = f.read()
        return head == b"%PDF-" and b"%%EOF" in tail and size > 20_000
    except OSError:
        return False

def pages(p):
    try:
        import pypdf
        return len(pypdf.PdfReader(str(p), strict=False).pages)
    except Exception:
        return None

entries, junk, dupes, seen = [], [], [], {}
codes = sorted(d.name for d in ROOT.iterdir() if d.is_dir() and re.fullmatch(r"\d{4}", d.name))

for code in codes:
    cdir = ROOT / code
    staging = []  # (path_on_disk, source_label, original_relpath)
    for z in sorted(cdir.glob("*.zip")):
        with zipfile.ZipFile(z) as zf:
            for info in zf.infolist():
                if info.is_dir():
                    continue
                parts = info.filename.split("/")
                base = parts[-1]
                rel = "/".join(parts[1:-1])
                if base.startswith("~$") or base.lower() in ("desktop.ini", "thumbs.db", ".ds_store") or info.file_size == 0:
                    junk.append(f"{code}/{info.filename}"); continue
                tmp = cdir / "_unzipped" / clean(rel) / clean(base)
                if not DRY:
                    tmp.parent.mkdir(parents=True, exist_ok=True)
                    with zf.open(info) as src, open(tmp, "wb") as dst:
                        shutil.copyfileobj(src, dst)
                staging.append((tmp, f"Drive zip {z.name}", info.filename))
        if not DRY:
            ZIPS.mkdir(exist_ok=True)
            shutil.move(str(z), ZIPS / f"{code}-{z.name}")
    for p in sorted(cdir.glob("*")):
        if p.is_file() and p.suffix.lower() != ".zip":
            staging.append((p, "loose", p.name))

    for path, source, orig in staging:
        if DRY:
            continue
        ext = path.suffix.lower()
        if ext == ".pdf" and not pdf_ok(path):
            junk.append(f"{code}/{orig} (broken PDF)"); path.unlink(); continue
        h = sha(path)
        if h in seen:
            dupes.append(f"{code}/{orig} = {seen[h]}"); path.unlink(); continue
        known = open_by_hash.get(h)
        cat = "textbooks" if known else classify(str(Path(orig).parent), path.name)
        dest = cdir / cat / path.name
        i = 2
        while dest.exists() and dest.resolve() != path.resolve():
            dest = cdir / cat / f"{path.stem} ({i}){path.suffix}"; i += 1
        dest.parent.mkdir(exist_ok=True)
        shutil.move(str(path), dest)
        rel = dest.relative_to(ROOT).as_posix()
        seen[h] = rel
        e = {
            "code": code, "file": rel, "category": cat, "format": ext.lstrip("."),
            "bytes": dest.stat().st_size, "sha256": h,
            "pages": pages(dest) if ext == ".pdf" else None,
            "source": known["source"] if known else source,
            "original_path": orig,
        }
        if known:
            e.update({"title": known["title"], "publisher": known["publisher"], "licence": known["licence"], "open_licence": True})
        e.update(hints(path.name))
        if ext != ".pdf":
            e["needs_conversion"] = True
        entries.append(e)
    shutil.rmtree(cdir / "_unzipped", ignore_errors=True)

if DRY:
    print("dry run: junk", len(junk)); sys.exit()

manifest = {
    "generated": datetime.now(timezone.utc).isoformat(timespec="seconds"),
    "root": "raw-library",
    "note": "Private household library; never committed (raw-library/ is gitignored). Categories: " + ", ".join(CATS) + ".",
    "count": len(entries),
    "files": entries,
    "removed": {"junk": junk, "duplicates": dupes},
}
json.dump(manifest, open(ROOT / "manifest.json", "w", encoding="utf-8"), indent=2, ensure_ascii=False)
from collections import Counter
print("files", len(entries), "junk", len(junk), "dupes", len(dupes))
for code in codes:
    print(code, dict(Counter(e["category"] for e in entries if e["code"] == code)))
print("needs conversion:", sum(1 for e in entries if e.get("needs_conversion")))
