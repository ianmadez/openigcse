"""List objectives that still need lesson notes and write batch briefs for subagents.

    python scripts/notes-todo.py                     # counts per subject
    python scripts/notes-todo.py 0610 --batches 10   # write raw-library/_index/briefs/0610-NN.json, 10 objectives each

A brief holds, per objective: code, wording, command word, topic, and the best confirmed textbook heading and a short
snippet for grounding, so a subagent never reads whole books. Objectives that already have
lesson-notes/<code>/<objective>.json are skipped, so re-running after a partial session continues where it stopped.
"""
import json, sys
from pathlib import Path

REPO = Path(__file__).resolve().parent.parent
NOTES = REPO / "lesson-notes"
MATCHES = REPO / "raw-library" / "_index" / "matches"
BRIEFS = REPO / "raw-library" / "_index" / "briefs"
SUBJECTS = ["0530", "0460", "0500", "0478", "0470", "0455", "0610", "0625", "0620", "0580"]  # thin coverage first

def todo(code):
    package = next(REPO.glob(f"curriculum-packages/{code}-*"))
    objectives = json.load(open(package / "objectives.json", encoding="utf-8"))
    done = {p.stem for p in (NOTES / code).glob("*.json")} if (NOTES / code).exists() else set()
    matches = {}
    path = MATCHES / f"{code}.json"
    if path.exists():
        for o in json.load(open(path, encoding="utf-8"))["objectives"]:
            matches[o["objective_code"]] = o
    out = []
    for o in objectives:
        if o["objective_code"] in done:
            continue
        m = matches.get(o["objective_code"], {})
        best = next((p for p in m.get("passages", []) if p.get("kind") == "read" and p.get("status") == "confirmed"), None)
        out.append({
            "objective_code": o["objective_code"],
            "objective_text": o["objective_text"],
            "command_word": o.get("command_word") or "",
            "supplement_text": o.get("supplement_text"),
            "topic": m.get("topic", ""),
            "grounding": None if not best else {
                "book": best["book"], "pages": f"{best['page_start']}-{best['page_end']}",
                "heading": best.get("heading"), "snippet": (best.get("snippet") or "")[:400],
            },
        })
    return out

def main():
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    if not args:
        for code in SUBJECTS:
            print(code, len(todo(code)), "objectives without notes")
        return
    size = int(sys.argv[sys.argv.index("--batches") + 1]) if "--batches" in sys.argv else 10
    BRIEFS.mkdir(parents=True, exist_ok=True)
    for code in args:
        for old in BRIEFS.glob(f"{code}-*.json"):
            old.unlink()
        items = todo(code)
        for i in range(0, len(items), size):
            (BRIEFS / f"{code}-{i // size + 1:02}.json").write_text(json.dumps(items[i:i + size], indent=1, ensure_ascii=False), encoding="utf-8")
        print(f"{code}: {len(items)} objectives -> {-(-len(items) // size)} briefs in {BRIEFS}")

if __name__ == "__main__":
    main()
