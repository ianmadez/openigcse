"""Stage B step 4: render page images for confirmed passages that need them.

    python scripts/library-pages.py

Reads raw-library/_index/image-pages.json ([file, page] pairs: scanned books, and IGCSE textbooks and workbooks where
diagrams matter) and writes raw-library/_index/pages/<sha256[:16]>/<page>.webp, 900 px wide, WebP quality 50 (about
70 KB a page). Existing images are skipped. Upload with `pnpm library:pages`.
"""
import io, json
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

import fitz
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent / "raw-library"
OUT = ROOT / "_index" / "pages"
WIDTH = 900

def render(job):
    file, sha, pages = job
    doc = fitz.open(ROOT / file)
    done = 0
    for n in pages:
        target = OUT / sha[:16] / f"{n}.webp"
        if target.exists() or n > doc.page_count:
            continue
        page = doc[n - 1]
        zoom = WIDTH / page.rect.width
        pix = page.get_pixmap(matrix=fitz.Matrix(zoom, zoom), alpha=False)
        image = Image.frombytes("RGB", (pix.width, pix.height), pix.samples)
        target.parent.mkdir(parents=True, exist_ok=True)
        buf = io.BytesIO()
        image.save(buf, "WEBP", quality=50, method=6)
        target.write_bytes(buf.getvalue())
        done += 1
    doc.close()
    return file, done

def main():
    manifest = {e["file"]: e["sha256"] for e in json.load(open(ROOT / "manifest.json", encoding="utf-8"))["files"]}
    wanted = {}
    for file, page in json.load(open(ROOT / "_index" / "image-pages.json", encoding="utf-8")):
        wanted.setdefault(file, []).append(page)
    jobs = [(file, manifest[file], sorted(pages)) for file, pages in wanted.items() if file in manifest]
    total = 0
    with ProcessPoolExecutor() as pool:
        for file, done in pool.map(render, jobs):
            total += done
            print(f"  {done:5} new  {file}")
    size = sum(p.stat().st_size for p in OUT.rglob("*.webp"))
    print(f"rendered {total} pages; {sum(1 for _ in OUT.rglob('*.webp'))} images, {size // 1048576} MB on disk")

if __name__ == "__main__":
    main()
