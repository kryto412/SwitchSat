"""Cuts answer-free question images (and separate rationale images) for math questions
from the question bank PDF.

  python -I -W ignore scripts/crop-math-images.py

Writes PNGs to public/uploads/math-q/ and a manifest to data/math-q-manifest.json.
A question image is only written if its text passes the leak check below.
"""
import fitz, glob, hashlib, json, os, re

PDF = "questionbank-export-2026-11-27.pdf"
OUT = "public/uploads/math-q"
MANIFEST = "data/math-q-manifest.json"
SCALE = 2.2
LEFT, RIGHT = 12, 600
PAGE_TOP = 12
LEAK = re.compile(r"Rationale|Correct\s+Answer\s*:|is\s+correct\b|correct\s+answer\s+is", re.I)


def label_rect(page, text):
    """A section heading: the word alone on its line at the left margin."""
    for block in page.get_text("dict")["blocks"]:
        for line in block.get("lines", []):
            content = "".join(s["text"] for s in line["spans"]).strip()
            if line["bbox"][0] < 40 and (content == text or (text.endswith(":") and content.startswith(text))):
                return fitz.Rect(line["bbox"])
    return None


def content_bottom(page, top, limit):
    boxes = [fitz.Rect(b[:4]) for b in page.get_text("blocks")]
    boxes += [d["rect"] for d in page.get_drawings() if d["rect"].height < 700]
    boxes += [fitz.Rect(i["bbox"]) for i in page.get_image_info()]
    ys = [min(r.y1, limit) for r in boxes if r.y1 > top + 1 and r.y0 < limit - 1]
    return min(max(ys) + 6, limit) if ys else None


def render(parts):
    """parts: [(page, rect)] stacked top to bottom into one opaque PNG."""
    pixes = [p.get_pixmap(matrix=fitz.Matrix(SCALE, SCALE), clip=r, alpha=False) for p, r in parts]
    if len(pixes) == 1:
        pix = pixes[0]
    else:
        pix = fitz.Pixmap(fitz.csRGB, fitz.IRect(0, 0, max(p.width for p in pixes), sum(p.height for p in pixes)), False)
        pix.clear_with(255)
        y = 0
        for p in pixes:
            p.set_origin(0, y)
            pix.copy(p, p.irect)
            y += p.height
    s = pix.samples
    if s[0::3] == s[1::3] == s[2::3]:
        pix = fitz.Pixmap(fitz.csGRAY, pix)
    return pix.tobytes("png"), pix.width, pix.height


def span(pages, start, end):
    """Rectangles from (page index, y) to (page index, y)."""
    parts = []
    for i in range(start[0], end[0] + 1):
        page = pages[i]
        top = start[1] if i == start[0] else PAGE_TOP
        limit = end[1] if i == end[0] else page.rect.height - 12
        bottom = content_bottom(page, top, limit)
        if bottom and bottom - top > 4:
            parts.append((page, fitz.Rect(LEFT, top, RIGHT, bottom)))
    return parts


def typed_answer(text):
    keys = []
    for pattern in (r"Correct Answer:[ \t]*([^\n]+)", r"The correct answer is (-?[\d,]*\.?\d+(?:/\d+)?)(?=[.,\s])",
                    r"Note that (.+?) (?:is an example|are examples) of ways? to enter"):
        m = re.search(pattern, " ".join(text.split()) if "Note" in pattern else text)
        if m:
            keys.append(m.group(1).strip().rstrip("."))
    return keys


def main():
    os.makedirs(OUT, exist_ok=True)
    os.makedirs("data", exist_ok=True)
    for old in glob.glob(OUT + "/*.png"):
        os.remove(old)
    doc = fitz.open(PDF)
    groups = []
    for i in range(doc.page_count):
        m = re.search(r"Question ID:\s*([0-9a-f]+)", doc[i].get_text())
        if m:
            groups.append((m.group(1), [i]))
        elif groups:
            groups[-1][1].append(i)

    manifest, failed = {}, []
    for qid, numbers in groups:
        pages = [doc[n] for n in numbers]
        if "\nMath\n" not in pages[0].get_text():
            continue
        question = label_rect(pages[0], "Question")
        rationale = answer = None
        for k, page in enumerate(pages):
            if not answer and (r := label_rect(page, "Correct Answer:")):
                answer = (k, r.y0)
            if not rationale and (r := label_rect(page, "Rationale")):
                rationale = (k, r.y0, r.y1)
        end = answer or (rationale and rationale[:2])
        if not question or not end:
            failed.append((qid, "missing heading"))
            continue
        parts = span(pages, (0, question.y1 + 2), (end[0], end[1] - 3))
        text = "\n".join(p.get_text("text", clip=r) for p, r in parts)
        if not parts or LEAK.search(text):
            failed.append((qid, "leak check" if parts else "empty"))
            continue
        png, w, h = render(parts)
        open(f"{OUT}/{qid}.png", "wb").write(png)
        full = "\n".join(p.get_text() for p in pages)
        entry = {"image": f"/uploads/math-q/{qid}.png", "width": w, "height": h, "pages": [n + 1 for n in numbers],
                 "stitched": len(parts) > 1, "hasChoices": bool(re.search(r"^A\.", text, re.M)),
                 "typedKeys": typed_answer(full)}
        if rationale:
            last = len(pages) - 1
            r_parts = span(pages, (rationale[0], rationale[2] + 2), (last, pages[last].rect.height - 12))
            if r_parts:
                png, _, _ = render(r_parts)
                # The hash keeps the answer's address from being guessable from the question's.
                name = f"{qid}-r-{hashlib.sha256(png).hexdigest()[:16]}.png"
                open(f"{OUT}/{name}", "wb").write(png)
                entry["rationale"] = f"/uploads/math-q/{name}"
        manifest[qid] = entry

    json.dump(manifest, open(MANIFEST, "w"), indent=1)
    size = sum(os.path.getsize(f) for f in glob.glob(OUT + "/*.png"))
    print(f"questions {len(manifest)}, rationale images {sum('rationale' in e for e in manifest.values())}, "
          f"stitched {sum(e['stitched'] for e in manifest.values())}, failed {len(failed)}, total {size / 1e6:.1f} MB")
    for qid, why in failed[:40]:
        print("FAILED", qid, why)


main()
