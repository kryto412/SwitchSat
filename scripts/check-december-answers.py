"""
Cross-check: the second layout of each December PDF (several questions per page) must show the same
correct answers as the first layout used by extract-december-pdfs.py.
  python -I -W ignore scripts/check-december-answers.py
"""
import json
import re
import sys

import fitz

sys.stdout.reconfigure(encoding="utf-8")
DOWNLOADS = r"C:/Users/VICTUS/Downloads/Telegram Desktop/"
BOOKS = [("December EBRW 2026.pdf", "RW", 303, 491), ("December SAT Math 2026.pdf", "MATH", 291, 433)]
parsed = {(q["section"], q["number"]): q for q in json.load(open("data/december-parsed.json", encoding="utf-8"))}
INNER = (0.894, 0.957, 0.906)


def near(c, t):
    return c is not None and all(abs(a - b) < 0.02 for a, b in zip(c, t))


bad = 0
total = 0
for file, section, first, last in BOOKS:
    doc = fitz.open(DOWNLOADS + file)
    found = {}
    current = None
    for pno in range(first - 1, last):
        page = doc[pno]
        greens = [fitz.Rect(d["rect"]) for d in page.get_drawings() if near(d.get("fill"), INNER) and d["rect"].width > 100]
        lines = []
        for b in page.get_text("dict")["blocks"]:
            for l in b.get("lines", []):
                t = "".join(s["text"] for s in l["spans"]).strip()
                if t:
                    x0, y0, x1, y1 = l["bbox"]
                    lines.append((y0, x0, x1, y1, t))
        lines.sort()
        texts = [l[4] for l in lines]
        expect_value = False
        for i, (y0, x0, x1, y1, t) in enumerate(lines):
            if t == "Mark for Review":
                current = next(int(texts[j]) for j in range(i - 1, i - 5, -1) if texts[j].isdigit())
                found.setdefault(current, {"letters": set(), "value": None})
                continue
            m = re.match(r"Q(\d+)\s*\S\s*Davomi", t)
            if m:
                current = int(m.group(1))
                continue
            if current is None:
                continue
            yc = (y0 + y1) / 2
            on_green = any(g.y0 - 1 <= yc <= g.y1 + 1 and g.x0 - 2 <= x0 and x1 <= g.x1 + 2 for g in greens)
            if re.match(r"^[A-D]\)( |$)", t) and on_green:
                found[current]["letters"].add(t[0])
            if expect_value:
                found[current]["value"] = (found[current]["value"] or "") + t
                expect_value = False
            if t == "Answer | Javob":
                expect_value = True
    print(section, "questions found in layout 2:", len(found))
    for n, f in sorted(found.items()):
        q = parsed.get((section, n))
        if not q:
            continue
        total += 1
        if q["qtype"] == "MCQ":
            ok = f["letters"] == {q["correct"]}
        else:
            v = (f["value"] or "").replace("−", "-")
            ok = bool(v) and v.replace(" ", "") .replace("/", "") .lstrip("-") != "" and (v == q["correct"].replace("−", "-") or re.sub(r"\D", "", v) == re.sub(r"\D", "", q["correct"]))
        if not ok:
            bad += 1
            print("MISMATCH", section, n, q["qtype"], q["correct"], f)
print("checked", total, "mismatches", bad)
