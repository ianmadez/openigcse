"""Stage B step 2b: mark matched passages confirmed / suggested / rejected by rule (spot-checked per subject).

    python scripts/library-confirm.py            # every matches file
    python scripts/library-confirm.py 0610

Per objective and kind (read, practice): the best passage is confirmed; others scoring >= 50% of the best are
confirmed; under 30% are rejected; the rest stay suggested ("Also in your library"). Read passages whose heading is a
key-terms or glossary page are rejected. A status set by hand ("confirmed_by": "session") is never changed.
"""
import json, re, sys
from collections import Counter
from pathlib import Path

MATCHES = Path(__file__).resolve().parent.parent / "raw-library" / "_index" / "matches"
RULE = "rule-2026-12-14"

def main():
    codes = sys.argv[1:] or [p.stem for p in sorted(MATCHES.glob("*.json"))]
    for code in codes:
        path = MATCHES / f"{code}.json"
        data = json.load(open(path, encoding="utf-8"))
        tally = Counter()
        for objective in data["objectives"]:
            for kind in ("read", "practice"):
                passages = [p for p in objective["passages"] if p.get("kind", "read") == kind]
                if not passages:
                    continue
                best = max(p["score"] for p in passages) or 1
                for i, p in enumerate(sorted(passages, key=lambda x: -x["score"])):
                    if p.get("confirmed_by") == "session":
                        tally[p["status"]] += 1
                        continue
                    ratio = p["score"] / best
                    head = (p.get("heading") or "").lower()
                    opening = (p.get("text") or "")[:300].lower()
                    glossary = (kind == "read" and re.search(r"key terms|glossary|appendix|accessibility|checklist|contents", head))                         or re.search(r"key terms|key equations|glossary|index", opening)
                    if glossary or ratio < 0.3:
                        p["status"] = "rejected"
                    elif i == 0 or ratio >= 0.5:
                        p["status"] = "confirmed"
                    else:
                        p["status"] = "suggested"
                    p["confirmed_by"] = RULE
                    tally[p["status"]] += 1
        json.dump(data, open(path, "w", encoding="utf-8"), indent=1, ensure_ascii=False)
        print(code, dict(tally))

if __name__ == "__main__":
    main()
